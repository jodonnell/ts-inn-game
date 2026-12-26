import type { Skunk } from "@/src/sim/state"
import { smooth } from "@/src/shared/render/easing"
import type { SkunkStance } from "./skunk"

/*
 * How the skunk moves: it ambles, with its nose down after something to eat. As it warns
 * somebody, it lifts its tail and stamps its forefeet. As it sprays, it stands on them.
 */

/** How far it gets with a swing of its legs and back, in tiles. */
const STRIDE = 0.42
/** How often it stamps, and sways its tail, in a second. */
const STAMPS = 3.2
const SWAYS = 0.35

type Moment = Readonly<{
  does: Skunk["does"]
  /** For how many seconds it has. */
  since: number
  /** How far it has walked, and how fast it goes, in tiles. */
  walked: number
  pace: number
  /** How far to its left is what it looks at. */
  towards: number
}>

export const skunkStanceAt = (
  { does, since, walked, pace, towards }: Moment,
  seconds: number,
  /** Little moves by itself. */
  isCalm: boolean,
): SkunkStance => {
  const swing = pace > 0 ? Math.sin((2 * Math.PI * walked) / STRIDE) : 0
  const sway = isCalm ? 0 : Math.sin(2 * Math.PI * SWAYS * seconds)
  const turn = Math.max(-0.8, Math.min(0.8, towards))
  const amble = {
    ...{ tips: 0, rise: 0.008 * Math.abs(swing), roll: 0.05 * swing },
    ...{ nod: 0.05, turn: pace > 0 ? 0 : turn },
    ...{ tailUp: 0.55, tipUp: 0.75, tailAside: 0.18 * sway + 0.1 * swing },
    legs: [swing, -swing, -swing, swing].map((each) => 0.5 * each),
  }
  if (does === "follows") return { ...amble, nod: 0.3 + 0.08 * sway }
  if (does === "warns") {
    const up = smooth(since / 0.25)
    const beat = isCalm ? 0 : Math.sin(2 * Math.PI * STAMPS * since)
    return {
      ...amble,
      ...{ tailUp: 0.55 + 0.95 * up, tipUp: 0.75 - 0.6 * up, tailAside: 0 },
      ...{ nod: 0.15, turn },
      legs: [Math.max(0, beat), Math.max(0, -beat), 0, 0].map((x) => 0.8 * x),
    }
  }
  if (does === "sprays") {
    const up = smooth(since / 0.2) * (1 - smooth((since - 1.2) / 0.3))
    return {
      ...amble,
      ...{ tips: 0.95 * up, rise: 0.12 * up, nod: -0.7 * up, turn: 0 },
      ...{ tailUp: 1.5, tipUp: 0.5, tailAside: 0 },
      legs: [0.95 * up, 0.95 * up, -0.7 * up, -0.7 * up],
    }
  }
  return amble
}
