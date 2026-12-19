import { signOf, standing, type Arm, type Leg, type Side } from "./stance"
import type { Stance } from "./stance"

/*
 * How people walk. It goes by how far they have come and not by time, so a foot
 * that is on the floor stays where it is while the body goes on over it. The
 * game's pace is quick for such short legs: there are moments when both feet
 * are in the air.
 */

/** How far ahead of the body a foot comes down. It leaves as far behind. */
const STEP = 0.2

const BOUNCE = { rise: 0.05, lean: 0.12, twist: 0.16, roll: 0.035 }
/** At this pace, in tiles a second, they move as much as `BOUNCE` says. */
const BRISK = 3.75

/** How far one gets with a step of each foot, at so many tiles a second. */
export const strideOf = (pace: number) => 0.35 + 0.26 * pace

/** A foot so much of the way through its stride, from when it comes down. */
const legAt = (at: number, pace: number): Leg => {
  const through = at - Math.floor(at)
  const down = (2 * STEP) / strideOf(pace)
  if (through < down) {
    return { ahead: STEP * (1 - (2 * through) / down), up: 0, toes: 0 }
  }
  const swing = (through - down) / (1 - down)
  const lifted = Math.sin(Math.PI * swing)
  return {
    ahead: -STEP * Math.cos(Math.PI * swing),
    up: 0.11 * lifted,
    toes: lifted * (0.9 - 1.5 * swing),
  }
}

/**
 * Someone after so many strides from where they stood, at so many tiles a
 * second. Whole numbers are halfway through the step of the left foot, as that
 * is nearest to standing. Only what it takes to walk is left of it if it is calm.
 */
export const walkAt = (
  strides: number,
  pace: number,
  isCalm = false,
): Stance => {
  const down = (2 * STEP) / strideOf(pace)
  const briskness = isCalm ? 0 : pace / BRISK
  const swing = Math.sin(2 * Math.PI * strides)
  const armAt = (side: Side): Arm => ({
    forward:
      0.12 + signOf(side) * swing * (isCalm ? 0.25 : 0.35 + 0.35 * briskness),
    out: 0.2,
    reach: 0.93 - 0.1 * briskness,
    elbow: 0.3,
  })
  const { head, face } = standing()
  return {
    arms: { left: armAt("left"), right: armAt("right") },
    legs: {
      left: legAt(strides + down / 2, pace),
      right: legAt(strides + down / 2 + 0.5, pace),
    },
    body: {
      lean: BOUNCE.lean * (isCalm ? 0.4 : briskness),
      twist: -BOUNCE.twist * briskness * swing,
      roll: BOUNCE.roll * briskness * swing,
      // Lowest over a foot, and highest between two steps
      rise:
        (BOUNCE.rise * briskness * (1 - Math.cos(4 * Math.PI * strides))) / 2,
    },
    // It looks where they go, whatever the body does.
    head: {
      ...head,
      turn: 0.7 * BOUNCE.twist * briskness * swing,
      nod: -0.5 * BOUNCE.lean * briskness,
    },
    face,
  }
}
