import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"

/* The lanes of the town, which never move, and what is laid along them by chance. */

const FINE = 1000

/** From one crossing to the next, each by its two ends. */
const LANES = CROSSINGS.flatMap((from) =>
  CROSSINGS.filter(
    (to) =>
      (to.x === from.x && to.y > from.y) || (to.y === from.y && to.x > from.x),
  )
    .toSorted((one, other) => farBetween(from, one) - farBetween(from, other))
    // The next one each way
    .filter(
      (to, i, all) =>
        all.findIndex((each) => (each.x === from.x) === (to.x === from.x)) ===
        i,
    )
    .map((to) => [from, to] as const),
)

type Laid = Readonly<{
  many: number
  /** They are no further than this from the middle of a lane, */
  aside: number
  /** and no nearer than this to the walker. */
  clear: number
}>

/** Where so many of something are now, all over the town: each lane has its turn. */
export const laidAlong = (
  what: string,
  seed: number,
  now: number,
  walker: Point,
  { many, aside, clear }: Laid,
): readonly Point[] => {
  const all: Point[] = []
  for (let i = 0; all.length < many; i += 1) {
    const by = (which: string) =>
      chance(seed, `${what} ${which} ${i}`, now, FINE) / FINE
    // One alone may be on any of them.
    const [from, to] =
      LANES[
        many < LANES.length
          ? chance(seed, `${what} lane ${i}`, now, LANES.length)
          : i % LANES.length
      ]
    const along = by("along")
    const off = Math.round((by("off") - 0.5) * 2 * aside)
    const isUpright = from.x === to.x
    const at = {
      x: Math.round(from.x + (to.x - from.x) * along) + (isUpright ? off : 0),
      y: Math.round(from.y + (to.y - from.y) * along) + (isUpright ? 0 : off),
    }
    if (farBetween(at, walker) > clear) all.push(at)
  }
  return all
}
