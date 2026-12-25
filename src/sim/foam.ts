import { CONFIG, type Config } from "./config"
import type { Job } from "./jobs"
import { isWithin } from "./reach"
import type { GameState } from "./state"
import {
  distance,
  isOverlapping,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * Too much soap in the washer: foam comes out of it, over the floor of the supply closet,
 * under its door and along the hallway. It lies in patches, each on a spot of its own that
 * follows from the world, and the state has only which of them there are. This is what
 * others ask about it. How it spreads and goes is in foamSpreads.ts.
 */

/** Where a patch of foam can lie: `far` is how many patches it is from the washer. */
export type FoamSpot = Rect &
  Readonly<{ id: string; room: string; far: number }>

/** The id of the job that stopping the washer is. */
export const SOAPY_WASHER = "soapy-washer"

/** How wide and deep a patch is. Two of them fill the depth of the hallway. */
const SIZE = 2 * CONFIG.unitsPerTile

type Found = Readonly<{
  washer: Rect
  spots: readonly FoamSpot[]
  /** The ids of those beside each. */
  beside: ReadonlyMap<string, readonly string[]>
}>
const known = new WeakMap<World, Found | null>()

/** Whether something stands on a place, and not only right beside it. */
const isUnder = ({ x, y }: Place, thing: Rect) =>
  isOverlapping({ x, y, width: 0, height: 0 }, thing)

/** All spots on the floor of a room, but for those with their middle under something. */
const spotsIn = ({ rooms }: World, room: string) => {
  const { floors, furniture, walls } = rooms[room]
  return floors.flatMap((floor, on) => {
    const [columns, rows] = [floor.width, floor.height].map((each) =>
      Math.ceil(each / SIZE),
    )
    return Array.from({ length: columns * rows }, (_, i) => {
      const x = floor.x + (i % columns) * SIZE
      const y = floor.y + Math.floor(i / columns) * SIZE
      return {
        // By the room and not the place, as rooms may move
        id: `foam-${room}-${on}-${i}`,
        ...{ room, x, y },
        width: Math.min(SIZE, floor.x + floor.width - x),
        height: Math.min(SIZE, floor.y + floor.height - y),
      }
    }).filter(
      (spot) =>
        ![...furniture, ...walls].some((each) => isUnder(middleOf(spot), each)),
    )
  })
}

/** Whether two areas share a part of an edge, and not only a corner. */
const isBeside = (one: Rect, other: Rect) => {
  const [wide, deep] = [
    Math.min(one.x + one.width, other.x + other.width) -
      Math.max(one.x, other.x),
    Math.min(one.y + one.height, other.y + other.height) -
      Math.max(one.y, other.y),
  ]
  return (wide === 0 && deep > 0) || (deep === 0 && wide > 0)
}

const findIn = (world: World): Found | null => {
  const { rooms } = world
  const [closet, room] =
    Object.entries(rooms).find(([, { furniture }]) =>
      furniture.some(({ kind }) => kind === "washer"),
    ) ?? []
  const washer = room?.furniture.find(({ kind }) => kind === "washer")
  const door = room?.doors[0]
  if (closet === undefined || !washer || !door) return null
  const beyond = door.to.room
  const back = rooms[beyond].doors.find(({ id }) => id === door.id)
  const all = [closet, beyond].flatMap((name) => spotsIn(world, name))
  /** Under the door it gets from any that it lies on to those on the other side. */
  const isUnderDoor = (one: (typeof all)[number]) => {
    const side = one.room === closet ? door : back
    return side !== undefined && isOverlapping(one, side)
  }
  const beside = new Map(
    all.map((one) => [
      one.id,
      all
        .filter((other) =>
          one.room === other.room
            ? isBeside(one, other)
            : isUnderDoor(one) && isUnderDoor(other),
        )
        .map(({ id }) => id),
    ]),
  )
  const [first] = all
    .filter((spot) => spot.room === closet)
    .toSorted(
      (one, other) =>
        distance(middleOf(one), middleOf(washer)) -
        distance(middleOf(other), middleOf(washer)),
    )
  const far = new Map([[first.id, 0]])
  // More are added while it goes through them.
  for (const [id, steps] of far)
    for (const next of beside.get(id) ?? [])
      if (!far.has(next)) far.set(next, steps + 1)
  const spots = all
    .flatMap((spot): FoamSpot[] => {
      const steps = far.get(spot.id)
      return steps === undefined ? [] : [{ ...spot, far: steps }]
    })
    .toSorted((one, other) => one.far - other.far)
  return { washer, spots, beside }
}

const foundIn = (world: World): Found | null => {
  const before = known.get(world)
  if (before !== undefined) return before
  const found = findIn(world)
  known.set(world, found)
  return found
}

/** All spots where foam can lie, from the washer on: none in an inn without one. */
export const foamSpotsOf = (world: World): readonly FoamSpot[] =>
  foundIn(world)?.spots ?? []

/** The spots right beside one of them, by their ids. */
export const spotsBeside = (world: World, id: string): readonly string[] =>
  foundIn(world)?.beside.get(id) ?? []

/** Whether the washer still foams. Nothing else can be done with it meanwhile. */
export const isFoaming = ({ foam }: Pick<GameState, "foam">): boolean =>
  foam !== null && foam.stopped === undefined

/** The patches there are now. */
export const patchesOf = (
  world: World,
  { foam }: Pick<GameState, "foam">,
): readonly FoamSpot[] =>
  foam === null
    ? []
    : foamSpotsOf(world).filter(({ id }) => Object.hasOwn(foam.spots, id))

/** Whether a place on the floor is under foam. */
export const isInFoam = (
  world: World,
  state: Pick<GameState, "foam">,
  place: Place,
): boolean =>
  patchesOf(world, state).some(
    (spot) => spot.room === roomAt(world, place) && isWithin(place, spot),
  )

/** The state with a washer that begins to foam, unless there is none or it does already. */
export const startFoam = (world: World, state: GameState): GameState =>
  state.foam || foamSpotsOf(world).length === 0
    ? state
    : { ...state, foam: { since: state.step, spots: {} } }

/** What there is to do about foam in a room: to stop the washer first, and to mop. */
export const foamJobsIn = (
  world: World,
  state: Pick<GameState, "foam">,
  room: string,
  { foam: { stopSteps, mopSteps } }: Config,
): Job[] => {
  const found = foundIn(world)
  const { foam } = state
  if (!found || !foam) return []
  const { x, y, width, height } = found.washer
  const washer: Job = {
    ...{ x, y, width, height, id: SOAPY_WASHER, type: "washer" },
    ...{ workSteps: stopSteps, work: foam.work ?? 0 },
  }
  const isHere = roomAt(world, middleOf(found.washer)) === room
  return [
    ...(isHere && isFoaming(state) ? [washer] : []),
    ...patchesOf(world, state)
      .filter((spot) => spot.room === room)
      .map(({ id, x, y, width, height }): Job => ({
        ...{ id, x, y, width, height, type: "foam" },
        ...{ workSteps: mopSteps, work: foam.spots[id] },
      })),
  ]
}
