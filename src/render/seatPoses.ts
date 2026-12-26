import { readInBed } from "./bedPoses"
import { smooth } from "@/src/shared/render/easing"
import { cross, scold } from "./feelings"
import { bothArms, sway, type Moment } from "./limbs"
import {
  BODY,
  signOf,
  standing,
  type Leg,
  type OwnSpot,
  type Side,
  type Stance,
} from "@/src/shared/render/stance"

/*
 * How people sit: at a desk, and in the seats of the lobby.
 */

/** Where the hands of someone are who works at a desk, with a laptop on it. */
export const KEYS_AT = { x: 0.085, y: 0.655, z: 0.35 }

/** Both arms of someone who types with their hands at these keys. */
const typing = (
  moment: Moment,
  body: Stance["body"],
  { x, y, z }: OwnSpot,
): Stance["arms"] => {
  // They type for a while, and then think.
  const types = smooth(1.2 + 2 * sway(moment, 0.11))
  const tap = (side: Side) =>
    0.012 *
    types *
    Math.max(0, sway(moment, side === "left" ? 2.3 : 3.1, x * signOf(side)))
  return bothArms(
    body,
    (side) => ({
      x: signOf(side) * x + 0.012 * types * sway(moment, 0.7),
      y: y + tap(side),
      z,
    }),
    0.8,
  )
}

/** On a chair with their legs under a desk, typing with both hands. */
export const work = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = { lean: 0.2 + 0.01 * breath, twist: 0, roll: 0, rise: -0.13 }
  const leg: Leg = { ahead: 0.17, up: 0, toes: 0.1 }
  return {
    ...standing(),
    arms: typing(moment, body, { ...KEYS_AT, y: KEYS_AT.y + body.rise }),
    legs: { left: leg, right: leg },
    body,
    head: {
      turn: 0.05 * sway(moment, 0.31),
      nod: 0.1 + 0.02 * breath,
      tilt: 0,
    },
    face: { eyes: 0.9, brows: 0.1, worry: 0, smile: 0.1, open: 0 },
  }
}

/** How high the hips are of who sits with their feet on the floor. */
export const SEATED = 0.46

/** On a seat with their feet on the floor before it, leaning back. */
export const sitBack = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = {
    ...{ lean: -0.16 + 0.01 * breath, twist: 0, roll: 0 },
    rise: SEATED - BODY.hip.y,
  }
  const leg = (side: Side): Leg => ({
    ...{ ahead: side === "left" ? 0.27 : 0.23, up: 0, toes: 0 },
  })
  return {
    ...standing(),
    // Their hands in their lap
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.13, y: SEATED + 0.09, z: 0.16 }),
      0.7,
    ),
    legs: { left: leg("left"), right: leg("right") },
    body,
    head: { turn: 0, nod: 0.12 + 0.01 * breath, tilt: 0 },
    face: { eyes: 0.95, brows: 0.1, worry: 0, smile: 0.35, open: 0 },
  }
}

/** Upright on a stool, with their hands on their knees. */
export const onStool = (moment: Moment): Stance => {
  const calm = sitBack(moment)
  const body = { ...calm.body, lean: 0.06 + 0.01 * sway(moment, 0.27) }
  return {
    ...calm,
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.15, y: SEATED + 0.07, z: 0.2 }),
      0.9,
    ),
    body,
    head: { ...calm.head, nod: 0.02 },
  }
}

/** The same with a phone in both hands, held as in bed. */
export const readInSeat = (moment: Moment): Stance => {
  const { arms, head, face } = readInBed(moment)
  return { ...sitBack(moment), arms, head, face }
}

/** Where the laptop is of who has it on their knees: the middle of its underside. */
export const LAPTOP_AT = { x: 0, y: 0.5, z: 0.31, tip: 0.06 }

/** On the same seat, typing on a laptop on their knees. */
export const workInSeat = (moment: Moment): Stance => {
  const calm = sitBack(moment)
  const body = { ...calm.body, lean: calm.body.lean + 0.24 }
  const { y, z } = LAPTOP_AT
  const { head, face } = work(moment)
  return {
    ...calm,
    arms: typing(moment, body, { x: KEYS_AT.x, y: y + 0.07, z: z - 0.05 }),
    body,
    head: { ...head, nod: head.nod + 0.22 },
    face,
  }
}

/** How high the hips are of who sits on the floor. */
const ON_FLOOR = 0.15

/** Down on the floor, with both legs straight ahead, and all else as when they stand. */
const onFloor = (stance: Stance): Stance => {
  const leg: Leg = { ahead: 0.27, up: 0.05, toes: -0.4 }
  const body = { ...stance.body, lean: -0.06, rise: ON_FLOOR - BODY.hip.y }
  return { ...stance, legs: { left: leg, right: leg }, body }
}

/** Sitting in, on the floor with their arms crossed, and shouting at everybody there. */
export const sitIn = (moment: Moment) => onFloor(cross(moment))
export const chant = (moment: Moment) => onFloor(scold(moment))
