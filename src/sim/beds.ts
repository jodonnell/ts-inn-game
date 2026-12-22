import type { Config } from "./config"
import type { GameState, Guest } from "./state"
import { isStuckIn } from "./walking"
import type { Place, Rect, World } from "./world"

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

/** Whether a guest is in bed, asleep or awake. */
export const isInBed = ({ doing }: Pick<Guest, "doing">) => doing !== undefined

export const isAsleep = ({ doing }: Pick<Guest, "doing">) =>
  doing === "sleeping"

/** Where someone gets into bed, right beside it, and where they then lie. */
export type WayToBed = Readonly<{ beside: Place; inBed: Place }>

/**
 * How someone at this place gets into the bed of a guest room: from the side
 * nearer to them, by its foot, as nightstands are by its head. It is null if the
 * room has no bed, or no side of it that anyone can stand at.
 */
export const wayToBed = (
  world: World,
  doors: GameState["doors"],
  room: string,
  from: Place,
  config: Config,
): WayToBed | null => {
  const bed = world.rooms[room].fixtures.find(({ type }) => type === "bed")
  if (!bed) return null
  // As near as anyone gets to it
  const off = config.playerHalfSize + 1
  const y = bed.y + bed.height
  const ways = [bed.x - off, bed.x + bed.width + off]
    .map((x, side) => ({ beside: { x, y }, inBed: spotInBed(bed, side) }))
    .filter(({ beside }) => !isStuckIn(world, doors, beside, config))
    .toSorted(
      (one, other) =>
        Math.abs(one.beside.x - from.x) - Math.abs(other.beside.x - from.x),
    )
  return ways[0] ?? null
}
