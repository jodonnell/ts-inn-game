import type { MapId, TwistedId } from "@/src/outside/combat/sim/yard/arena"
import { BLOCKS, movesIn } from "@/src/outside/town/sim/map/twisted"
import { TILE } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"

/*
 * Where the diner is: always the same in the town of the refuge, and in any place of one that
 * rearranges itself. So who lives in it, and what they do there, stays on the town's plan.
 */

const DINER = BLOCKS.findIndex(({ id }) => id === "diner")

const isTwisted = (map: MapId | undefined): map is TwistedId =>
  map !== undefined && map.startsWith("twisted ")

/** How far it is from where the plan has it, in units. */
const moveOf = (map: MapId | undefined): Point => {
  if (!isTwisted(map)) return { x: 0, y: 0 }
  const { x, y } = movesIn(map)[DINER]
  return { x: x * TILE, y: y * TILE }
}

/** A place on the plan, as it is in this town, */
export const fromPlan = <T extends Point>(
  map: MapId | undefined,
  what: T,
): T => {
  const by = moveOf(map)
  return { ...what, x: what.x + by.x, y: what.y + by.y }
}
/** and the other way round. */
export const onPlan = (
  map: MapId | undefined,
  { x, y }: Readonly<{ x: number; y: number }>,
): Point => {
  const by = moveOf(map)
  return { x: x - by.x, y: y - by.y }
}
/** The same of one that is given in tiles of the plan. */
export const inTown = (
  map: MapId | undefined,
  { x, y }: Readonly<{ x: number; y: number }>,
): Point => fromPlan(map, { x: Math.round(x * TILE), y: Math.round(y * TILE) })
