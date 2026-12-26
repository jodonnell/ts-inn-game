import type { Config } from "./config"
import type {
  Doing,
  GameState,
  Guest,
  Rising,
  Sleepwalking,
  Upset,
} from "./state"
import { isStuckIn } from "./walking"
import { middleOf, type Place, type Rect, type World } from "./world"

/** How many can sleep in a bed, each on a side of their own. */
export const BED_SIDES = 2

/** Where someone lies who sleeps on this side of a bed, from its left. */
export const spotInBed = (
  { x, y, width, height }: Rect,
  side: number,
): Place => ({
  x: x + Math.round((width * (side + 0.5)) / BED_SIDES),
  y: y + Math.round(height / 2),
})

/** Whether someone gets up from their bed or chair. */
export const isRising = (doing: Doing | undefined): doing is Rising =>
  typeof doing === "object" && "rises" in doing

/** Whether a player has upset someone: woken them, or walked in on them. */
export const isUpset = (doing: Doing | undefined): doing is Upset =>
  typeof doing === "object" && "upset" in doing

/** Whether someone walks in their sleep, or is on their way back from that. */
export const isSleepwalking = (
  doing: Doing | undefined,
): doing is Sleepwalking => typeof doing === "object" && "sleepwalks" in doing

/** What someone does, or goes back to if a player walked in on them. */
export const beforeUpset = (doing: Doing | undefined): Doing | undefined =>
  (isUpset(doing) && doing.then) || doing

/** Whether a guest is in bed, asleep or awake, or gets up from it. */
export const isInBed = ({ doing }: Pick<Guest, "doing">): boolean => {
  if (isRising(doing)) return doing.from === "bed"
  if (isUpset(doing)) return !doing.then || isInBed({ doing: doing.then })
  // In somebody else's
  if (isSleepwalking(doing)) return doing.sleepwalks === "lies"
  return doing === "sleeping" || doing === "reading"
}

/** Whether a guest sits at the desk of their room, or gets up from it. */
export const isAtDesk = ({ doing }: Pick<Guest, "doing">): boolean => {
  if (isRising(doing)) return doing.from === "desk"
  if (isUpset(doing)) return isAtDesk({ doing: doing.then })
  return doing === "working"
}

/** Whether a guest sits in a seat of the lobby, or gets up from it. */
export const isInSeat = ({ doing }: Pick<Guest, "doing">): boolean =>
  isRising(doing) ? doing.from === "seat" : doing === "sitting"

/** Whether they are where nobody can stand: in bed, or on a chair or a sofa. */
export const isOffFeet = (guest: Pick<Guest, "doing">): boolean =>
  isInBed(guest) || isAtDesk(guest) || isInSeat(guest)

export const isAsleep = ({ doing }: Pick<Guest, "doing">) =>
  doing === "sleeping"

/** Whether they need no lamp: they sleep, also if they are about meanwhile. */
export const needsNoLamp = (guest: Pick<Guest, "doing">): boolean =>
  isAsleep(guest) || isSleepwalking(guest.doing)

/**
 * Where someone gets into bed or onto a chair, right beside it, and where they
 * then lie or sit. They get up the same way.
 */
export type WayDown = Readonly<{ beside: Place; down: Place }>

export const bedOf = ({ rooms }: World, room: string) =>
  rooms[room].fixtures.find(({ type }) => type === "bed")

/**
 * The fixtures with a room's bed as someone who has left it leaves it. If nobody
 * had made it, what was begun of that stays.
 */
export const withBedUnmade = (
  world: World,
  fixtures: GameState["fixtures"],
  room: string,
): GameState["fixtures"] => {
  const bed = bedOf(world, room)
  return bed && fixtures[bed.id].done
    ? { ...fixtures, [bed.id]: { done: false, work: 0 } }
    : fixtures
}

/** As near as anyone gets to something solid. */
export const offOf = ({ playerHalfSize }: Config) => playerHalfSize + 1

/**
 * How someone at this place gets into the bed of a guest room: from the side
 * nearer to them, by its foot, as nightstands are by its head, unless somebody
 * already lies there. It is null if the room has no bed, or no side of it that
 * anyone can stand at.
 */
export const wayToBed = (
  world: World,
  doors: GameState["doors"],
  room: string,
  from: Place,
  config: Config,
  /** Where others lie. */
  taken: readonly Place[] = [],
): WayDown | null => {
  const bed = bedOf(world, room)
  if (!bed) return null
  const off = offOf(config)
  const y = bed.y + bed.height
  const ways = [bed.x - off, bed.x + bed.width + off]
    .map((x, side) => ({ beside: { x, y }, down: spotInBed(bed, side) }))
    .filter(({ beside }) => !isStuckIn(world, doors, beside, config))
    .toSorted(
      (one, other) =>
        Math.abs(one.beside.x - from.x) - Math.abs(other.beside.x - from.x),
    )
  const isFree = ({ down }: WayDown) =>
    !taken.some(({ x, y }) => x === down.x && y === down.y)
  return ways.find(isFree) ?? ways[0] ?? null
}

/** How someone sits down at the desk of a guest room, or null if it has none. */
export const wayToDesk = (
  { rooms, guestRooms }: World,
  room: string,
): WayDown | null => {
  const { atDesk } = guestRooms[room]
  const chair = rooms[room].furniture.find(({ kind }) => kind === "desk-chair")
  return atDesk && chair ? { beside: atDesk, down: middleOf(chair) } : null
}
