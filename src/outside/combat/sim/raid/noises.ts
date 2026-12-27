import type { Point } from "@/src/shared/sim/places"
import { isUp } from "../yard/fighters"
import type { Yard } from "../yard/state"
import { inHand, type Held } from "./kit"
import { RAID } from "./numbers"

/** Something to be heard in a step, and how far if nothing is in between. */
export type Noise = Point &
  Readonly<{
    far: number
    /** Somebody calls all others to there. */
    calls?: Point
  }>

const soundOf = (held: Held) => (held === "pistol" ? "shot" : held)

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
      fired > before[id].fired ? noises[soundOf(inHand(fighter))] : 0,
      rolls !== undefined ? noises.roll : 0,
      goes ? (runs ? noises.run : noises.walk) : 0,
    )
    if (far > 0) all.push({ x, y, far })
  }
  return all
}

/** Those who have begun to call in the step before this one. */
export const callsIn = (foes: Yard["foes"], now: number): readonly Noise[] => {
  const all: Noise[] = []
  for (const id in foes) {
    const { x, y, kind, does, since, mind } = foes[id]
    if (kind !== "caller" || does !== "runs" || since !== now - 1) continue
    all.push({ x, y, far: RAID.noises.call, calls: mind?.at ?? { x, y } })
  }
  return all
}
