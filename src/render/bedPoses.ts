import { smooth } from "@/src/shared/render/easing"
import { armTo, bothArms, mixParts, sway, type Moment } from "./limbs"
import {
  signOf,
  standing,
  type Arm,
  type Leg,
  type Side,
  type Stance,
} from "@/src/shared/render/stance"

/*
 * In bed, people hold themselves as if they stood there: `lying.ts` lays them
 * down. So `lean` brings the chest up off the mattress.
 */

/** On their back with the head on a pillow, until how far it is wakes them. */
export const wake = (moment: Moment): Stance => {
  const awake = smooth(((moment.share ?? 0.5) - 0.4) / 0.2)
  const breath = (1 - 0.5 * awake) * sway(moment, 0.2)
  const arm: Arm = { forward: 0.03, out: 0.04, reach: 0.97, elbow: 0.2 }
  return {
    ...standing(),
    arms: { left: arm, right: arm },
    body: { lean: 0.2 + 0.014 * breath, twist: 0, roll: 0, rise: 0 },
    head: { turn: 0.24, nod: 0.45 + 0.02 * breath, tilt: 0.08 },
    face: {
      ...{ eyes: 0.8 * awake, brows: 0.35 * awake, worry: 0.2 * awake },
      ...{ smile: 0, open: 0.12 * (1 - awake) },
    },
  }
}

/** A start, as at thunder. */
export const startle = (moment: Moment): Stance => {
  const lying = wake(moment)
  return {
    ...lying,
    body: { ...lying.body, lean: 0.31 },
    head: { turn: 0.1, nod: 0.52, tilt: 0 },
    face: { eyes: 1.25, brows: 1, worry: 0.7, smile: -0.4, open: 0.35 },
  }
}

/** The head up off the pillow, to be heard through the door. */
export const callOut = (moment: Moment): Stance => {
  const beat = sway(moment, 2.4)
  const lying = wake(moment)
  return {
    ...lying,
    body: { lean: 0.58, twist: 0.12, roll: 0, rise: 0 },
    head: { turn: 0.55, nod: 0.06 - 0.04 * beat, tilt: 0 },
    face: {
      ...{ eyes: 0.9, brows: 0.7, worry: 0.3, smile: 0 },
      open: 0.78 + 0.22 * beat,
    },
  }
}

/** Up on the left hand, to look at what is beside the bed on that side. */
export const propUp = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = { lean: 1 + 0.01 * breath, twist: 0.7, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: {
      left: armTo(body, "left", { x: 0.31, y: 0.7, z: -0.07 }, 0.3),
      right: armTo(body, "right", { x: 0.02, y: 0.3, z: 0.2 }, 0.6),
    },
    body,
    head: { turn: 1.2, nod: -0.35, tilt: 0.45 },
    face: { eyes: 0.85, brows: 0.2, worry: 0.4, smile: -0.2, open: 0 },
  }
}

/**
 * Sitting up in bed, woken and cross, with both hands on the quilt. `share` is how
 * much they shout: with a fist in the air.
 */
export const sitUp = (moment: Moment): Stance => {
  const shouts = moment.share ?? 0.5
  const beat = sway(moment, 2.4)
  const breath = sway(moment, 0.27)
  const body = {
    lean: 1.15 + 0.01 * breath + 0.12 * shouts,
    ...{ twist: 0.08 * shouts, roll: 0, rise: 0 },
  }
  const lap = (side: Side) =>
    armTo(body, side, { x: signOf(side) * 0.17, y: 0.3, z: 0.24 }, 0.5)
  const fist = armTo(
    body,
    ...(["right", { x: -0.3, y: 0.42, z: 0.75 + 0.05 * beat }, 0.5] as const),
  )
  return {
    ...standing(),
    arms: { left: lap("left"), right: mixParts(lap("right"), fist, shouts) },
    body,
    head: { turn: 0.1, nod: 0.3 + 0.03 * beat * shouts, tilt: 0 },
    face: {
      ...{ eyes: 0.85 + 0.15 * shouts, brows: -0.5, worry: -1, smile: -1 },
      open: shouts * (0.7 + 0.25 * beat),
    },
  }
}

/** Where someone who reads in bed holds their phone: its middle, and how it is tipped. */
export const PHONE_AT = { x: 0, y: 0.19, z: 0.37, tip: -2.75 }

/** Sitting up in bed as `sitUp` does, with a phone in both hands, at ease. */
export const readInBed = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  // A thumb goes over it now and then.
  const swipe = Math.max(0, sway(moment, 0.9)) * smooth(2 * sway(moment, 0.13))
  const body = { lean: 1.15 + 0.01 * breath, twist: 0, roll: 0, rise: 0 }
  const { x, y, z } = PHONE_AT
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: x + signOf(side) * 0.07,
        y: y + 0.065 - (side === "left" ? 0.02 * swipe : 0),
        z: z - 0.05 + (side === "left" ? 0.02 * swipe : 0),
      }),
      0.7,
    ),
    body,
    head: { turn: 0, nod: 0.7 + 0.02 * breath, tilt: 0.05 },
    face: { eyes: 0.8, brows: 0.1, worry: 0.1, smile: 0.15, open: 0 },
  }
}

/** On the edge of something as high as their knees, about to get up. */
export const perch = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = { lean: 0.16 + 0.01 * breath, twist: 0, roll: 0, rise: -0.1 }
  const leg: Leg = { ahead: 0.2, up: 0, toes: 0.1 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.17, y: 0.35, z: 0.17 }),
      0.7,
    ),
    legs: { left: leg, right: leg },
    body,
    head: { turn: 0, nod: -0.05, tilt: 0 },
  }
}
