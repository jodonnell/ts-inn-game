import type { Point } from "../world"
import { isUp } from "../yard/fighters"
import type { Yard } from "../yard/state"
import { inHand } from "./arms"
import { RAID } from "./numbers"

/** Something to be heard in a step, and how far if nothing is in between. */
export type Noise = Point &
  Readonly<{
    far: number
    /** Somebody calls all others there. */
    isCall?: true
  }>

/** What players did in a step that can be heard, from how they were before and after it. */
export const noisesOf = (
  before: Yard["fighters"],
  after: Yard["fighters"],
): readonly Noise[] => {
  const { noises } = RAID
  const all: Noise[] = []
  for (const id in after) {
    const fighter = after[id]
    if (!isUp(fighter)) continue
    const { x, y, fired, rolls, goes, runs } = fighter
    const far = Math.max(
      fired > before[id].fired ? noises[inHand(before[id]) ?? "shot"] : 0,
      rolls !== undefined ? noises.roll : 0,
      goes ? (runs ? noises.run : noises.walk) : 0,
    )
    if (far > 0) all.push({ x, y, far })
  }
  return all
}
