import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { distanceSquared, nearestInReach } from "./reach"
import type { AlarmClock, GameState, Guest } from "./state"
import {
  isOverlapping,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * The eleven alarm clocks of Kevin Strand: where they stand, and which of them rings.
 * When they do, and what comes of it, is in alarms.ts.
 */

/** What is shouted by whom one of them wakes, */
export const WOKEN_BY_CLOCK = [
  ...(["stopThatClock", "howManyClocks"] as const),
] as const satisfies readonly LineId[]

export const isShoutedAtClock = (line: LineId): boolean =>
  WOKEN_BY_CLOCK.some((each) => each === line)

/** and by him, as one goes off. */
export const PRAISES_OF_CLOCKS = [
  ...(["wasOnlyTheDemo", "isAFeature"] as const),
] as const satisfies readonly LineId[]

/** Whether a guest is Kevin, who sleeps through any noise. */
export const isKevin = ({ named }: Pick<Guest, "named">): boolean =>
  named === "kevin"

export const isRinging = ({ rings }: AlarmClock): boolean => rings !== undefined

type Room = World["rooms"][string]

/** Where one can stand in a room: along its back walls first, clear of all else. */
const freeSpotsIn = (
  { floors, walls, furniture, fixtures, doors }: Room,
  { unitsPerTile, troubles }: Config,
): readonly Rect[] => {
  const { size } = troubles.alarms
  const taken = [...walls, ...furniture, ...fixtures, ...doors]
  const across = floors.flatMap(({ x, y, width, height }) =>
    Array.from({ length: Math.floor(width / unitsPerTile) }, (_, i) => ({
      x: x + i * unitsPerTile + (unitsPerTile - size) / 2,
      ...{ top: y, rows: Math.floor(height / unitsPerTile) },
    })),
  )
  const rows = Math.max(0, ...across.map((each) => each.rows))
  const all = Array.from({ length: rows }, (_, row) =>
    across
      .filter((each) => row < each.rows)
      .map(({ x, top }) => ({
        ...{ x, y: top + row * unitsPerTile },
        ...{ width: size, height: size },
      }))
      .filter((spot) => !taken.some((each) => isOverlapping(each, spot))),
  )
  return all.flat()
}

/** So many of these, from one end of the first row to the other. */
const spread = (spots: readonly Rect[], count: number): readonly Rect[] => {
  const row = spots.filter(({ y }) => y === spots[0]?.y)
  const from = row.length >= count ? row : spots
  return Array.from(
    { length: Math.min(count, from.length) },
    (_, i) => from[Math.floor(((i + 0.5) * from.length) / count)],
  )
}

/** The one that is furthest from a place. */
const furthest = (spots: readonly Rect[], from: Place): readonly Rect[] =>
  spots
    .toSorted(
      (one, other) =>
        distanceSquared(middleOf(other), from) -
        distanceSquared(middleOf(one), from),
    )
    .slice(0, 1)

const known = new WeakMap<World, Map<string, readonly Rect[]>>()

/**
 * Where each clock stands while he has a room, in their order: some in there, the others
 * along the hallway as samples, and the last one far from the desk, which he leaves behind.
 */
export const clockSpots = (
  world: World,
  home: string,
  config: Config,
): readonly Rect[] => {
  const all = known.get(world) ?? new Map<string, readonly Rect[]>()
  known.set(world, all)
  const found = all.get(home)
  if (found) return found
  const { hours, inRoom } = config.troubles.alarms
  const { hallwayEntrance } = world.guestRooms[home]
  const inHallway = hours.length - inRoom - 1
  const free = (room: string) => freeSpotsIn(world.rooms[room], config)
  const spots = [
    ...spread(free(home), inRoom),
    ...spread(free(roomAt(world, hallwayEntrance)), inHallway),
    ...furthest(free(roomAt(world, world.desk)), world.desk),
  ]
  all.set(home, spots)
  return spots
}

type Around = Pick<GameState, "clocks">

/** Where each stands that rings now, and which it is. */
export const ringingClocks = (
  world: World,
  { clocks }: Around,
  config: Config,
): readonly (Rect & Readonly<{ clock: number; since: number }>)[] => {
  if (!clocks?.all.some(isRinging)) return []
  const spots = clockSpots(world, clocks.room, config)
  return clocks.all.flatMap(({ rings }, clock) =>
    rings === undefined ? [] : [{ ...spots[clock], clock, since: rings }],
  )
}

/** Whether one rings in a guest room, so that its guest is glad of whoever comes. */
export const isRingingIn = (
  world: World,
  state: Around,
  room: string,
  config: Config,
): boolean =>
  ringingClocks(world, state, config).some(
    (spot) => roomAt(world, middleOf(spot)) === room,
  )

/** What a tap beside one that rings does, by which it is. */
export type SilenceTap = Readonly<{ kind: "silence"; clock: number }>

/** The one that a player would silence from here. */
export const silenceTapOf = (
  world: World,
  state: Around,
  from: Place,
  config: Config,
): SilenceTap | null => {
  const here = roomAt(world, from)
  const near = ringingClocks(world, state, config).filter(
    (spot) => roomAt(world, middleOf(spot)) === here,
  )
  const found = nearestInReach(from, near, config)
  return found ? { kind: "silence", clock: found.clock } : null
}

/** One that doesn't ring, and won't again. */
export const turnedOff = ({ at }: AlarmClock): AlarmClock => ({ at, off: true })

/** The clocks once a player has silenced one. A second who does finds it quiet. */
export const silence = (
  clocks: GameState["clocks"],
  { clock }: SilenceTap,
): GameState["clocks"] =>
  clocks && isRinging(clocks.all[clock])
    ? { ...clocks, all: clocks.all.with(clock, turnedOff(clocks.all[clock])) }
    : clocks
