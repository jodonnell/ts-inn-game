import { smooth } from "@/src/shared/render/easing"
import {
  armTo,
  armTowards,
  bothArms,
  braced,
  mixParts,
  sway,
  type Moment,
} from "./limbs"
import {
  signOf,
  standing,
  type Arm,
  type Stance,
} from "@/src/shared/render/stance"

/*
 * How people hold themselves who talk or smoke, and how they show what they feel.
 */

/** Turns are taken in a conversation: a few words, and then a nod or two. */
export const TURN_SECONDS = 4.8
export const talk = (moment: Moment): Stance => {
  const rest = standing()
  const at = moment.isCalm ? 0.25 : (moment.seconds / TURN_SECONDS) % 1
  // Speaks in the first half, with a hand up, and listens in the other.
  const speaks = smooth(at / 0.16) * smooth((0.6 - at) / 0.16)
  const beat = speaks * sway(moment, 1.25)
  const nods = (1 - speaks) * smooth(sway(moment, 1.25) * 0.8)
  const raised = armTowards(
    "right",
    { x: -0.25 - 0.05 * beat, y: 0.64 + 0.04 * beat, z: 0.24 },
    0.6,
  )
  return {
    ...rest,
    arms: {
      left: rest.arms.left,
      right: mixParts(rest.arms.right, raised, speaks),
    },
    body: { ...rest.body, lean: 0.05 * speaks, twist: 0.06 * speaks },
    head: { turn: 0, nod: 0.16 * nods - 0.04 * speaks, tilt: 0.06 * beat },
    face: {
      ...rest.face,
      brows: 0.5 * speaks,
      open: speaks * (0.35 + 0.35 * sway(moment, 2.7)),
    },
  }
}

/** Talks and listens with the phone's handset at the right ear. */
export const onPhone = (moment: Moment): Stance => {
  const { arms, body, head, face } = talk(moment)
  const rest = standing()
  return {
    ...rest,
    arms: {
      left: arms.left,
      right: armTowards("right", { x: -0.34, y: 1, z: 0.12 }, 0.9),
    },
    ...{ body: { ...rest.body, lean: body.lean }, face },
    head: { ...head, tilt: 0.08 },
  }
}

/** Where a cigarette is from the hand that holds it: its middle. */
export const CIGARETTE_AT = { x: 0.03, y: 0.045, z: 0.05 }
/** One drag on it takes so many seconds, from one to the next. */
const DRAG_SECONDS = 5.5
/** Standing about with a cigarette, which goes to the mouth now and then. */
export const smoke = (moment: Moment): Stance => {
  const breath = sway(moment, 0.2)
  const at = moment.isCalm ? 0 : (moment.seconds / DRAG_SECONDS) % 1
  const drags = smooth((at - 0.1) / 0.12) * smooth((0.42 - at) / 0.12)
  // And then it goes out through the mouth, up into the air.
  const blows = smooth((at - 0.44) / 0.08) * smooth((0.72 - at) / 0.12)
  const body = { lean: 0.08 + 0.012 * breath, twist: 0, roll: 0.03, rise: 0 }
  const low = armTowards("right", { x: -0.3, y: 0.66, z: 0.2 }, 0.8)
  const high = armTowards("right", { x: -0.12, y: 0.9, z: 0.3 }, 0.9)
  return {
    ...standing(),
    arms: {
      // Over the belly, under the other elbow
      left: armTo(body, "left", { x: -0.06, y: 0.53, z: 0.2 }, 0.8),
      right: mixParts(low, high, drags),
    },
    body,
    head: { turn: 0.12 * blows, nod: 0.05 - 0.22 * blows, tilt: 0.05 },
    face: {
      ...{ eyes: 0.65 - 0.3 * drags, brows: 0, worry: -0.2, smile: -0.3 },
      open: 0.35 * blows,
    },
  }
}

/** Out of breath: bent over with the hands on the knees, puffing. */
export const puff = (moment: Moment): Stance => {
  const heave = sway(moment, 1.1)
  const body = {
    lean: 0.82 - 0.06 * heave,
    twist: 0,
    roll: 0,
    rise: -0.05 + 0.012 * heave,
  }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.1, y: 0.27, z: 0.14 }),
      0.9,
    ),
    body,
    head: { turn: 0, nod: -0.35 - 0.08 * heave, tilt: 0 },
    face: {
      ...{ eyes: 0.6, brows: 0.4, worry: 0.8, smile: -0.3 },
      open: 0.5 + 0.35 * heave,
    },
  }
}

/** Soaked and waiting: huddled up, arms round themselves, trembling. */
export const shiver = (moment: Moment): Stance => {
  // It comes over them in waves.
  const wave = 0.55 + 0.45 * sway(moment, 0.4)
  const shake = wave * sway(moment, 8)
  const body = {
    lean: 0.2,
    twist: 0.09 * shake,
    roll: 0.035 * shake,
    rise: -0.035,
  }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * -0.16 + 0.03 * shake,
        y: side === "left" ? 0.66 : 0.56,
        z: side === "left" ? 0.3 : 0.27,
      }),
      1.1,
    ),
    body,
    head: { turn: 0.05 * shake, nod: 0.2, tilt: 0.03 * shake },
    face: {
      ...{ eyes: 0.75, brows: 0.3, worry: 1, smile: -1 },
      open: 0.15 + 0.12 * shake,
    },
  }
}

/** A weight off their mind: a hand on the heart, a deep breath and a smile. */
export const relief = (moment: Moment): Stance => {
  const sigh = sway(moment, 0.35)
  const body = { lean: -0.06 + 0.04 * sigh, twist: 0, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: {
      left: standing().arms.left,
      right: armTo(body, "right", { x: 0.03, y: 0.63, z: 0.23 }, 0.9),
    },
    body,
    head: { turn: 0, nod: -0.1 + 0.05 * sigh, tilt: 0.1 },
    face: { eyes: 0.85, brows: 0.8, worry: 0.3, smile: 1, open: 0 },
  }
}

/** Both hands at the cheeks, and the mouth open. */
export const dismay = (moment: Moment): Stance => {
  const shake = sway(moment, 0.9)
  const body = { lean: -0.06, twist: 0, roll: 0.03 * shake, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.23, y: 0.98, z: 0.22 }),
      0.9,
    ),
    body,
    head: { turn: 0.14 * shake, nod: -0.04, tilt: 0 },
    face: { eyes: 1.25, brows: 1, worry: 1, smile: -1, open: 1 },
  }
}

/** Both arms up in the air, flailing, and screaming at the top of their voice. */
export const panic = (moment: Moment): Stance => {
  const flail = sway(moment, 2.3)
  const body = { lean: -0.04, twist: 0.1 * flail, roll: 0.05 * flail, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        // Clear of the head, which is as wide as arms are long
        x: signOf(side) * 0.52,
        y: 1.04 + 0.2 * signOf(side) * flail,
        z: 0.2,
      }),
      1,
    ),
    body,
    head: { turn: 0.12 * flail, nod: -0.2, tilt: 0.06 * flail },
    face: { eyes: 1.35, brows: 1, worry: 1, smile: -1, open: 1 },
  }
}

/** Hidden behind something low: down on their heels, with both hands over the mouth. */
export const hide = (moment: Moment): Stance => {
  const giggles = 0.02 * sway(moment, 1.6)
  const body = { lean: 0.5, twist: 0, roll: giggles, rise: -0.15 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.1, y: 0.62, z: 0.42 }),
      0.7,
    ),
    legs: braced(0.1),
    body,
    // They peep over it.
    head: { turn: 0, nod: -0.45, tilt: giggles },
    face: { eyes: 1.25, brows: 0.8, worry: 0.2, smile: 0.8, open: 0 },
  }
}

/** Arms in the air, and hopping. */
export const cheer = (moment: Moment): Stance => {
  const up = 0.12 * Math.max(0, sway(moment, 1.8))
  const wave = sway(moment, 1.8)
  const body = { lean: -0.06, twist: 0.05 * wave, roll: 0, rise: up }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * (0.5 + 0.05 * wave),
        y: 1.15 + 0.06 * wave,
        z: 0.12,
      }),
      1,
    ),
    legs: { left: { ahead: 0, up, toes: 0 }, right: { ahead: 0, up, toes: 0 } },
    body,
    head: { turn: 0, nod: -0.15, tilt: 0.05 * wave },
    face: { eyes: 1.2, brows: 0.8, worry: 0, smile: 1, open: 1 },
  }
}

/** Asleep on their feet: both arms held out ahead, their head to one side, and swaying. */
export const sleepwalk = (moment: Moment): Stance => {
  const sways = sway(moment, 0.35)
  const body = { lean: 0.02, twist: 0, roll: 0.04 * sways, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * 0.15,
        y: 0.9 + 0.03 * signOf(side) * sways,
        z: 0.5,
      }),
      0.6,
    ),
    body,
    head: { turn: 0, nod: 0.14, tilt: 0.16 + 0.05 * sways },
    // As good as shut
    face: { eyes: 0.08, brows: 0.3, worry: 0, smile: 0.1, open: 0.12 },
  }
}

/** Bitten from behind: they hop, with both hands on their bum, and yelp. */
export const yowch = (moment: Moment): Stance => {
  const hops = 2.2
  const up = 0.22 * Math.max(0, sway(moment, hops))
  const wince = sway(moment, 2 * hops)
  const body = { lean: 0.16, twist: 0, roll: 0.05 * wince, rise: up }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * 0.12,
        y: 0.45 + body.rise,
        z: -0.2,
      }),
      1.2,
    ),
    legs: {
      left: { ahead: 0.06, up, toes: 0.5 * Math.min(1, 5 * up) },
      right: { ahead: -0.06, up, toes: 0.5 * Math.min(1, 5 * up) },
    },
    body,
    head: { turn: 0.1 * wince, nod: -0.28, tilt: 0.06 * wince },
    face: { eyes: 1.4, brows: 1, worry: 1, smile: -1, open: 1 },
  }
}

/** Arms crossed, chin up, tapping with a foot. */
export const cross = (moment: Moment): Stance => {
  const tap = Math.max(0, sway(moment, 2.2))
  const no = sway(moment, 0.7) * smooth(2 * sway(moment, 0.12))
  const body = { lean: -0.08, twist: 0.04 * no, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * -0.15,
        y: side === "left" ? 0.62 : 0.57,
        z: side === "left" ? 0.24 : 0.2,
      }),
      1.3,
    ),
    legs: {
      left: { ahead: 0, up: 0, toes: 0 },
      right: { ahead: 0.1, up: 0.02, toes: -0.1 - 0.35 * tap },
    },
    body,
    head: { turn: 0.2 * no, nod: -0.06, tilt: 0.05 },
    face: { eyes: 0.8, brows: -0.4, worry: -1, smile: -1, open: 0 },
  }
}

/** A start, as at somebody who walks in: both hands go up. */
export const jolt = (moment: Moment): Stance => {
  const shake = sway(moment, 3)
  const body = { lean: -0.14, twist: 0, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * 0.38,
        y: 1 + 0.01 * shake,
        z: 0.16,
      }),
      0.6,
    ),
    body,
    head: { turn: 0, nod: -0.08, tilt: 0 },
    face: { eyes: 1.3, brows: 1, worry: 0.6, smile: -0.6, open: 0.8 },
  }
}

/** At a stampede: they hop on the spot with their hands in the air, and gape at it. */
export const aghast = (moment: Moment): Stance => {
  const hop = Math.abs(sway(moment, 1.6))
  const wave = sway(moment, 3.1)
  const rise = 0.13 * hop
  const body = { lean: -0.12, twist: 0.05 * wave, roll: 0, rise }
  const foot = { ahead: 0, up: rise, toes: 0.5 * hop }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * (0.42 + 0.03 * wave),
        y: 1.02 + rise,
        z: 0.14,
      }),
      0.6,
    ),
    legs: { left: foot, right: foot },
    body,
    head: { turn: 0, nod: -0.06, tilt: 0.05 * wave },
    face: { eyes: 1.35, brows: 1, worry: 0.8, smile: -0.5, open: 1 },
  }
}

/** Shouts at somebody, with a fist in the air. */
export const scold = (moment: Moment): Stance => {
  const beat = sway(moment, 2.4)
  const rest = standing()
  const body = { lean: 0.12 + 0.02 * beat, twist: 0.08, roll: 0, rise: 0 }
  return {
    ...rest,
    arms: {
      left: armTo(body, "left", { x: 0.3, y: 0.55, z: 0.06 }, 0.9),
      right: armTo(
        body,
        "right",
        { x: -0.36, y: 0.98 + 0.05 * beat, z: 0.2 },
        0.8,
      ),
    },
    legs: braced(0.07),
    body,
    head: { turn: 0, nod: 0.03 * beat, tilt: 0 },
    face: {
      ...{ eyes: 1, brows: -0.5, worry: -1, smile: -1 },
      open: 0.7 + 0.25 * beat,
    },
  }
}

/** A breath as deep as can be, with the shoulders up and the eyes all but shut. */
export const breatheIn = (): Stance => {
  const body = { lean: -0.2, twist: 0, roll: 0, rise: 0.02 }
  const arm: Arm = { forward: -0.15, out: 0.62, reach: 0.9, elbow: 0.9 }
  return {
    ...standing(),
    arms: { left: arm, right: arm },
    body,
    head: { turn: 0, nod: -0.32, tilt: 0 },
    face: { eyes: 0.15, brows: 0.9, worry: 0.7, smile: -0.4, open: 0.1 },
  }
}

/** And out with all of it: they sag, and shake their head. */
export const letGo = (moment: Moment): Stance => {
  const no = sway(moment, 0.7)
  const arm: Arm = { forward: 0.42, out: 0.06, reach: 1, elbow: 0.1 }
  return {
    ...standing(),
    arms: { left: arm, right: arm },
    legs: braced(0.04),
    body: { lean: 0.42, twist: 0.03 * no, roll: 0, rise: -0.07 },
    head: { turn: 0.22 * no, nod: 0.1, tilt: 0.06 },
    face: { eyes: 0.35, brows: 0.5, worry: 1, smile: -1, open: 0.75 },
  }
}

/** Turned away: the head hangs, and so do the arms. */
export const slump = (moment: Moment): Stance => {
  const sigh = sway(moment, 0.3)
  const arm: Arm = { forward: 0.22, out: 0.04, reach: 1, elbow: 0.1 }
  return {
    ...standing(),
    arms: { left: arm, right: arm },
    body: { lean: 0.22 + 0.02 * sigh, twist: 0, roll: 0, rise: -0.04 },
    head: { turn: 0, nod: 0.34, tilt: 0.08 },
    face: { eyes: 0.6, brows: 0.2, worry: 1, smile: -1, open: 0 },
  }
}
