import { CONFIG } from "@/src/sim/config"
import type { OnWall } from "@/src/sim/world"

/*
 * The rooms of the inn, for tests of its floor plan.
 */

export const TILE = CONFIG.unitsPerTile

/** What something covers along its wall, from where to where. */
export const spanOf = ({ x, y, facing }: OnWall, width: number) => {
  const middle = facing === "south" ? x : y
  return [middle - width / 2, middle + width / 2] as const
}

export const shared = (one: readonly number[], other: readonly number[]) =>
  Math.min(one[1], other[1]) - Math.max(one[0], other[0])
