import type { Vector4 } from "three"
import type { TownThing } from "@/src/outside/town/sim/map/kinds"
import { coversOf } from "./covering"
import type { PartId } from "@/src/outside/town/sim/map/lakeside"
import { BLOCKS } from "./homeBlocks"
import { MOST_SHOWN } from "./material"
import type { TownMoment } from "./townScene"

/*
 * The inn is closed, so its roofs don't go away as those of houses do: there would only be the
 * tops of its walls. They get thin about whoever is behind them, as the firs do.
 */

/** How quickly, a second */
const QUICK = 7
/** One who has gone on is still the same if they are so near to where they were, in tiles. */
const SAME = 1

type At = Readonly<{ x: number; z: number }>

/** How high firs are, which also stand where a part of the inn isn't built yet. */
const FIRS = { ground: 1, top: 4.5 }

/** Keeps in `spots` who is to be shown, and in their `w` how much. */
export const createShowing = (
  corner: Readonly<{ x: number; y: number }>,
  spots: readonly Vector4[],
  /** Firs hide who is behind them too: other things are never so tall. */
  things: readonly TownThing[] = [],
  isBuilt: (part: PartId) => boolean = () => true,
  /** Whether what hides somebody moves about, so that it can't be known who is behind it. */
  isAnywhere = false,
) => {
  const firs = things.filter(({ kind }) => kind === "pine")
  const blocks = [
    ...BLOCKS.map((block) => ({
      ...{ x: block.x + corner.x, y: block.y + corner.y },
      ...{ width: block.width, depth: block.depth },
      heights: {
        ground: (block.from ?? 0) + block.walls,
        top: (block.from ?? 0) + block.walls + block.rises / 2,
      },
      part: block.part,
      isUpstairs: block.isUpstairs,
    })),
    // Their lower branches are wide, and it is these that hide somebody.
    ...firs.map(({ x, y, width, depth }) => ({
      ...{ x: x - 0.5, y: y - 0.5, width: width + 1, depth: depth + 1 },
      heights: FIRS,
      ...{ part: undefined, isUpstairs: undefined },
    })),
  ]
  for (const spot of spots) spot.set(0, 0, 0, 0)
  const isCovered = (at: At) =>
    blocks.some((block) => {
      const isThere = !block.part || isBuilt(block.part)
      // Firs stand on the ground only.
      if (!isThere && block.isUpstairs) return false
      const heights = isThere ? block.heights : FIRS
      return coversOf(block, heights, { own: null, foes: [at] }).near
    })
  return {
    show({
      own,
      players,
      foes,
      passed,
    }: Pick<TownMoment, "own" | "players" | "foes" | "passed">) {
      const isOwn = (at: At) => own?.x === at.x && own.z === at.z
      const all = [
        ...(own ? [own] : []),
        ...players.filter((each) => !isOwn(each)),
        ...foes,
      ]
      const covered = (isAnywhere ? all : all.filter(isCovered)).slice(
        0,
        MOST_SHOWN,
      )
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
