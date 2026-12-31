import type { Vector4 } from "three"
import { MOST_SHOWN } from "./material"
import type { TownMoment } from "./townScene"

/*
 * Firs get thin about whoever is behind them. As they move about, it can't be known who that is, so
 * it is so for all who are dangerous.
 */

/** How quickly, a second */
const QUICK = 7
/** One who has gone on is still the same if they are so near to where they were, in tiles. */
const SAME = 1

/** Keeps in `spots` who is to be shown, and in their `w` how much. */
export const createShowing = (spots: readonly Vector4[]) => {
  for (const spot of spots) spot.set(0, 0, 0, 0)
  return {
    show({ foes, passed }: Pick<TownMoment, "foes" | "passed">) {
      const covered = foes.slice(0, MOST_SHOWN)
      const share = Math.min(1, passed * QUICK)
      const free = new Set(spots)
      const fresh = covered.filter((at) => {
        const spot = [...free].find(
          ({ x, z, w }) => w > 0 && Math.hypot(x - at.x, z - at.z) < SAME,
        )
        if (!spot) return true
        free.delete(spot)
        spot.set(at.x, 0.8, at.z, spot.w + (1 - spot.w) * share)
        return false
      })
      for (const spot of free) {
        spot.w -= spot.w * share
        if (spot.w < 0.02) spot.w = 0
      }
      const byLeast = [...free].toSorted((one, other) => one.w - other.w)
      fresh.forEach((at, i) => byLeast[i]?.set(at.x, 0.8, at.z, share))
    },
  }
}
