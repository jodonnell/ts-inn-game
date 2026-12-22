import type { Config } from "./config"
import type { Doing, GameState, Guest, Rising } from "./state"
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

/** Whether a guest is in bed, asleep or awake, or gets up from it. */
export const isInBed = ({ doing }: Pick<Guest, "doing">): boolean => {
  if (isRising(doing)) return doing.from === "bed"
  return (
    doing === "sleeping" || doing === "reading" || typeof doing === "object"
  )
}

/** Whether a guest sits at the desk of their room, or gets up from it. */
export const isAtDesk = ({ doing }: Pick<Guest, "doing">): boolean =>
  isRising(doing) ? doing.from === "desk" : doing === "working"

/** Whether they are where nobody can stand: in bed, or on a chair. */
export const isOffFeet = (guest: Pick<Guest, "doing">): boolean =>
  isInBed(guest) || isAtDesk(guest)

export const isAsleep = ({ doing }: Pick<Guest, "doing">) =>
  doing === "sleeping"

/**
 * Where someone gets into bed or onto a chair, right beside it, and where they
 * then lie or sit. They get up the same way.
 */
export type WayDown = Readonly<{ beside: Place; down: Place }>

const bedOf = ({ rooms }: World, room: string) =>
  rooms[room].fixtures.find(({ type }) => type === "bed")

/** As near as anyone gets to something solid. */
const offOf = ({ playerHalfSize }: Config) => playerHalfSize + 1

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

/** Whether a straight way leads through an area, and not only along its edge. */
const leadsThrough = (from: Place, to: Place, area: Rect) => {
  let [enters, leaves] = [0, 1]
  for (const [start, end, least, size] of [
    [from.x, to.x, area.x, area.width],
    [from.y, to.y, area.y, area.height],
  ]) {
    const [near, far] = [least - start, least + size - start]
    const way = end - start
    if (way === 0) {
      if (near >= 0 || far <= 0) return false
      continue
    }
    enters = Math.max(enters, Math.min(near / way, far / way))
    leaves = Math.min(leaves, Math.max(near / way, far / way))
  }
  return enters < leaves
}

/**
 * Where to walk to next on the way to another place in a room: there, or round
 * the foot of the bed if that is in the way.
 */
export const roundBed = (
  world: World,
  room: string,
  from: Place,
  to: Place,
  config: Config,
): Place => {
  const bed = bedOf(world, room)
  if (!bed) return to
  const off = offOf(config)
  const area = {
    x: bed.x - off,
    y: bed.y - off,
    width: bed.width + 2 * off,
    height: bed.height + 2 * off,
  }
  if (!leadsThrough(from, to, area)) return to
  const corners = [bed.x - off, bed.x + bed.width + off].map((x) => ({
    x,
    y: bed.y + bed.height + off,
  }))
  const last = corners.find((corner) => !leadsThrough(corner, to, area))
  if (!last) return to
  return leadsThrough(from, last, area)
    ? (corners.find(
        (corner) => corner !== last && !leadsThrough(from, corner, area),
      ) ?? to)
    : last
}
