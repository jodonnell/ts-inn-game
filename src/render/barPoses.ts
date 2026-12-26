import { smooth } from "@/src/shared/render/easing"
import { rhythmOf } from "./life"
import { armTo, bothArms, braced, sway, type Moment } from "./limbs"
import { sitBack } from "./seatPoses"
import {
  signOf,
  standing,
  type Side,
  type Stance,
} from "@/src/shared/render/stance"

/*
 * How people make drinks behind the counter of the bar, and wait for them and drink them
 * before it.
 */

/** One hand on the counter, and the other pulls the tap. */
export const pullTap = (moment: Moment): Stance => {
  const breath = sway(moment, 0.3)
  const body = { lean: 0.12 + 0.01 * breath, twist: 0.1, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: {
      left: armTo(body, "left", { x: 0.15, y: 0.84, z: 0.28 }, 0.6),
      right: armTo(body, "right", { x: -0.08, y: 1.05, z: 0.34 }, 0.8),
    },
    legs: braced(0.05),
    body,
    head: { turn: 0.08, nod: 0.2, tilt: 0.05 },
  }
}

/** A bottle held high in one hand, over the glass in the other. */
export const pourDrink = (moment: Moment): Stance => {
  const pour = sway(moment, 0.6)
  const body = { lean: 0.08, twist: 0.14, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: {
      left: armTo(
        body,
        ...(["left", { x: 0.27, y: 0.9 + 0.02 * pour, z: 0.4 }] as const),
        0.9,
      ),
      right: armTo(body, "right", { x: 0.06, y: 0.74, z: 0.32 }, 0.6),
    },
    legs: braced(0.05),
    body,
    head: { turn: 0.25, nod: 0.12, tilt: -0.06 },
  }
}

/** Both hands on a shaker to their left, where the camera sees it, as fast as they can. */
export const shake = (moment: Moment): Stance => {
  const shakes = sway(moment, 4.2)
  const body = {
    ...{ lean: -0.04, twist: 0.12 * shakes, roll: 0.05 * shakes },
    rise: 0.012 * Math.abs(shakes),
  }
  const arm = (side: Side) =>
    armTo(
      body,
      side,
      {
        x: side === "left" ? 0.37 : 0.2,
        y: (side === "left" ? 0.98 : 0.84) + 0.08 * shakes,
        z: 0.24 + 0.05 * shakes,
      },
      0.9,
    )
  return {
    ...standing(),
    arms: { left: arm("left"), right: arm("right") },
    legs: braced(0.07),
    body,
    head: { turn: 0.15, nod: 0.04 * shakes, tilt: -0.12 },
    face: { eyes: 0.8, brows: 0.4, worry: 0, smile: 0.7, open: 0.1 },
  }
}

/** Both forearms on what is before them. How high that is goes with the seat. */
export const sitAtBar = (moment: Moment): Stance => {
  const breath = sway(moment, 0.25)
  const calm = sitBack(moment)
  const body = { ...calm.body, lean: 0.1 + 0.012 * breath }
  return {
    ...calm,
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.13, y: 0.76, z: 0.33 }),
      0.8,
    ),
    body,
    head: { turn: 0.14 * sway(moment, 0.11), nod: 0.03 * breath, tilt: 0 },
    face: { ...calm.face, smile: 0.5 },
  }
}

/** The same, but they have waited for too long: they drum with a hand, and look about. */
export const drum = (moment: Moment): Stance => {
  const calm = sitAtBar(moment)
  const beat = Math.max(0, sway(moment, 3.4))
  const looks = sway(moment, 0.22)
  return {
    ...calm,
    arms: {
      // Their chin is on this one.
      left: armTo(calm.body, "left", { x: 0.1, y: 0.86, z: 0.27 }, 0.9),
      right: armTo(
        calm.body,
        ...(["right", { x: -0.17, y: 0.76 + 0.11 * beat, z: 0.35 }] as const),
        0.8,
      ),
    },
    head: { turn: 0.3 * looks, nod: 0.06 + 0.05 * beat, tilt: 0.16 },
    face: { eyes: 0.6, brows: -0.5, worry: -0.6, smile: -0.7, open: 0 },
  }
}

/** Asleep, with their head on both arms, which lie on what is before them. */
export const sleepAtBar = (moment: Moment): Stance => {
  const breath = sway(moment, 0.2)
  const calm = sitAtBar(moment)
  const body = { ...calm.body, lean: 0.58 + 0.02 * breath, rise: -0.02 }
  return {
    ...calm,
    arms: bothArms(
      body,
      (side) => ({ x: -signOf(side) * 0.05, y: 0.76, z: 0.36 }),
      0.9,
    ),
    body,
    head: { turn: 0.25, nod: 0.5, tilt: 0.3 },
    face: { eyes: 0, brows: 0, worry: 0, smile: 0.3, open: 0.35 },
  }
}

/** With their glass at their mouth. */
export const sipAtBar = (moment: Moment): Stance => {
  const calm = sitAtBar(moment)
  const { left } = calm.arms
  return {
    ...calm,
    arms: {
      left,
      right: armTo(calm.body, "right", { x: -0.1, y: 0.9, z: 0.35 }, 0.9),
    },
    head: { turn: 0, nod: -0.14, tilt: 0 },
    face: { ...calm.face, eyes: 0.5, smile: 0.2 },
  }
}

/** One sip is this long after another, begins and ends so far into that, and takes so long. */
const SIPS = { every: 5.2, from: 1.4, to: 2.9, lift: 0.45 }

/** How near to their mouth somebody has their glass at some second, from 0 to 1. */
export const sipsAt = (id: string, seconds: number): number => {
  const { every, from, to, lift } = SIPS
  const at = (seconds + (rhythmOf(id) % 52) / 10) % every
  return smooth((at - from) / lift) * smooth((to - at) / lift)
}
