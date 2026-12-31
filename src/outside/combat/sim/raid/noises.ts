import type { Point } from "@/src/shared/sim/places"
import { isUp } from "../yard/fighters"
import type { Yard } from "../yard/state"
import { weaponOf } from "./kit"
import { RAID } from "./numbers"

/** Something to be heard in a step, and how far if nothing is in between. */
export type Noise = Point &
  Readonly<{
    far: number
    /** Somebody calls all others to there. */
    calls?: Point
  }>

/** What others notice of what each has with them. Whoever isn't there carries nothing. */
export type Carried = Readonly<
  Record<
    string,
    Readonly<{
      /** How far their steps are heard, in percent of those of who carries nothing. */
      loud: number
      /** How far off an idea of where they are can be, in percent of the same. */
      strays: number
    }>
  >
>

/** What players did in a step that can be heard, from how they were before and after it. */
export const noisesOf = (
  before: Yard["fighters"],
  after: Yard["fighters"],
  carried: Carried,
): readonly Noise[] => {
  const { noises } = RAID
  const all: Noise[] = []
  for (const id in after) {
    const fighter = after[id]
    if (!isUp(fighter)) continue
    const { x, y, fired, rolls, goes, runs, hidden } = fighter
    const steps = runs ? noises.run : noises.walk
    const far = Math.max(
      fired > before[id].fired ? weaponOf(fighter).noise : 0,
      // Of who is hidden only shots are heard.
      rolls !== undefined && !hidden ? noises.roll : 0,
      goes && !hidden
        ? Math.round((steps * (carried[id]?.loud ?? 100)) / 100)
        : 0,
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
