import { Color } from "three"
import type { EndingMoment } from "@/src/sim/ending"
import type { Daylight } from "./daylight"
import { smooth } from "@/src/shared/render/easing"

/*
 * The headlights of who comes in the evening of the first day: see src/sim/ending.ts.
 * As they turn in, their light comes low through the windows, and sweeps over the room.
 */

const LIGHT = { color: new Color(0xffefc9), strength: 26 }
/** What the windows give off then, and how they look. */
const GLOW = { color: new Color(0xffe6b8), strength: 9 }
const PANE = { high: new Color(0x8f8568), low: new Color(0xfff3d4) }
/** As far to the west, and then to the east, for each tile it falls, and to the south. */
const SWEEP = { from: -3.2, to: 3.4, south: 2.6 }
/** What part of the time it takes to come up, and to go again. */
const FADES = 0.22
/** With reduced motion it only gets lighter for a while, from straight ahead. */
const CALM = { across: 0.4, strength: 0.4 }

/** How bright they are, from 0 to 1. */
const brightnessAt = (share: number) =>
  smooth(share / FADES) * smooth((1 - share) / FADES)

/** The light of a moment of the ending, with the headlights in it. */
export const withHeadlights = (
  daylight: Daylight,
  ending: EndingMoment | null,
  isCalm: boolean,
): Daylight => {
  if (ending?.part !== "headlights") return daylight
  const { share } = ending
  const bright = brightnessAt(share) * (isCalm ? CALM.strength : 1)
  const across = SWEEP.from + (SWEEP.to - SWEEP.from) * share
  // Never straight along a wall: the shader divides by it.
  const x = isCalm ? CALM.across : across || 0.01
  const pane = (part: "high" | "low") =>
    daylight.pane[part].clone().lerp(PANE[part], bright)
  return {
    ...daylight,
    shift: { x, z: SWEEP.south },
    // There is no moon to be seen in that storm.
    sun: { color: LIGHT.color, strength: LIGHT.strength * bright },
    glow: {
      color: daylight.glow.color.clone().lerp(GLOW.color, bright),
      strength:
        daylight.glow.strength +
        (GLOW.strength - daylight.glow.strength) * bright,
    },
    pane: { high: pane("high"), low: pane("low") },
  }
}
