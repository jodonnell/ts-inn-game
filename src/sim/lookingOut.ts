import { followedAt, hallwayDoorOf, passesAt } from "./children"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { endingAt } from "./ending"
import { isOut } from "./outings"
import type { GameState } from "./state"
import { findRoom, roomAt, type Place, type World } from "./world"
import { lineSteps } from "./speech"

/*
 * Guests look out of their rooms at the children, one after another, and the picture
 * stops at each of them until one has read what they say: see uproar.ts for the rest of
 * what everybody makes of it, and children.ts for how they run.
 */

/** What guests say who look out, one after the other. No more of them do. */
export const LOOKS_AT_THEM = [
  ...(["looksOut", "looksOutToo", "looksOutLast"] as const),
] as const satisfies readonly LineId[]

/** The first opens their door so many seconds before the first child is there, */
const BEFORE = 0.3
/** and says something so much later. */
const SAYS_AFTER = 0.25
/** It stays for so long after it has been said, to be read. */
const READS = 1.15
/** So long after one has shut their door, the next opens theirs. */
const NEXT_AFTER = 0.7
/** The picture takes so long from one to the next, */
const GLIDES = 1
/** and from the last on to the far end of the hallway. */
const GOES_ON = 1.5

/** Somebody who looks out, in seconds from when the children come. */
export type LookingOut = Readonly<{
  guest: string
  room: string
  line: LineId
  /** Their door is open from then until then. */
  from: number
  until: number
  saysAt: number
}>

/** Whether a place is where the children run by the end, or outside the front door. */
export const isInTheWay = (world: World, place: Place) => {
  const room = findRoom(world, place)
  return (
    room !== undefined &&
    world.rooms[room].floors.some(({ kind }) =>
      ["lobby", "hallway", "street"].includes(kind),
    )
  )
}

type Around = Pick<GameState, "guests">

/** Who looks out, in the order in which the children come past. */
export const looksOut = (
  world: World,
  { guests }: Around,
  config: Config,
): readonly LookingOut[] => {
  const first = new Map<string, Readonly<{ guest: string; passes: number }>>()
  const hallway = hallwayDoorOf(world)?.to.room
  for (const guest of guests) {
    const { id, room, place } = guest
    if (room === null || first.has(room)) continue
    if (isOut(guest) || isInTheWay(world, place)) continue
    const { hallwayEntrance } = world.guestRooms[room]
    // They don't come by the rooms of a wing.
    if (roomAt(world, hallwayEntrance) !== hallway) continue
    const passes = passesAt(world, hallwayEntrance, config)
    if (passes < Infinity) first.set(room, { guest: id, passes })
  }
  return [...first]
    .toSorted(([, one], [, other]) => one.passes - other.passes)
    .slice(0, LOOKS_AT_THEM.length)
    .reduce<readonly LookingOut[]>((before, [room, { guest, passes }], nth) => {
      const line = LOOKS_AT_THEM[nth]
      const last = before[nth - 1]?.until ?? -Infinity
      const from = Math.max(passes - BEFORE, last + NEXT_AFTER)
      const saysAt = from + SAYS_AFTER
      const said = lineSteps(line, config) / config.stepsPerSecond
      const until = saysAt + said + READS
      return [...before, { guest, room, line, from, until, saysAt }]
    }, [])
}

const smooth = (share: number) => share * share * (3 - 2 * share)

type When = Around & Pick<GameState, "step" | "playFrom" | "players" | "visit">

/**
 * What the picture shows in place of where the player is, or null for that: once the
 * children are through the door of the hallway, it follows them down there, and stops at
 * each guest who looks out.
 */
export const watchedAt = (
  world: World,
  state: When,
  alpha: number,
  /** With reduced motion, it stands still at each place, and doesn't move between them. */
  isCalm: boolean,
  config: Config,
): Place | null => {
  const now = endingAt(state, alpha, config)
  if (now?.part !== "children") return null
  const { seconds } = now
  const followed = followedAt(world, seconds, config)
  const end = followed && followedAt(world, Infinity, config)
  if (!followed || !end) return null
  const looks = looksOut(world, state, config)
  const stops = [
    ...looks.map(({ room }) => world.guestRooms[room].hallwayEntrance.x),
    end.x,
  ]
  const gone = looks.filter(({ until }) => until <= seconds).length
  if (isCalm || gone === 0)
    return {
      x: isCalm ? stops[gone] : Math.max(stops[0], followed.x),
      y: end.y,
    }
  const lasts = gone === looks.length ? GOES_ON : GLIDES
  const share = Math.min(1, (seconds - looks[gone - 1].until) / lasts)
  const [from, to] = [stops[gone - 1], stops[gone]]
  return { x: from + (to - from) * smooth(share), y: end.y }
}
