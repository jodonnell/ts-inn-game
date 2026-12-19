/*
 * How someone holds themselves, as plain numbers: no three.js. `figures.ts` only
 * puts the joints of their shape that way. Lengths are in tiles and angles in
 * radians, in their own space: x to their left, y up from their feet, and z
 * ahead.
 */

/** Their own left and right. */
export const SIDES = ["left", "right"] as const
export type Side = (typeof SIDES)[number]
/** Which way along x a side is. */
export const signOf = (side: Side) => (side === "left" ? 1 : -1)

/** A place in someone's own space. */
export type OwnSpot = Readonly<{ x: number; y: number; z: number }>

/**
 * The joints, for someone who stands upright. People have big heads and short
 * legs: the camera is far away, and heads and hands tell what they are up to.
 */
export const BODY = {
  hip: { x: 0.09, y: 0.36 },
  /** From the hip to the knee, and on to the ankle. */
  leg: { upper: 0.15, lower: 0.15 },
  shoulder: { x: 0.2, y: 0.745 },
  /** From the shoulder to the elbow, and on to the middle of the hand. */
  arm: { upper: 0.165, lower: 0.175 },
  /** What the head turns on, and its middle. */
  neck: 0.82,
  head: { y: 1.13, radius: 0.3 },
} as const

type Each<T> = Readonly<Record<Side, T>>

/** An arm by where its hand is from its shoulder. The elbow bends to suit. */
export type Arm = Readonly<{
  /** Raised ahead: 0 hangs down, and a quarter turn points ahead. */
  forward: number
  /** Away from the body, to its own side. */
  out: number
  /** How far off the hand is: 1 is as far as the arm goes, held straight. */
  reach: number
  /** The elbow turned outwards. At 0 it points back. */
  elbow: number
}>

/** A leg by where its foot is, from where one stands. The knee bends to suit. */
export type Leg = Readonly<{
  ahead: number
  up: number
  /** The toes pointed down. */
  toes: number
}>

export type Stance = Readonly<{
  arms: Each<Arm>
  legs: Each<Leg>
  body: Readonly<{
    /** From the hips: ahead, turned to their left, and over to their right. */
    lean: number
    twist: number
    roll: number
    /** How much higher the hips are than when standing. */
    rise: number
  }>
  head: Readonly<{
    /** To their left, down, and over to their right. */
    turn: number
    nod: number
    tilt: number
  }>
}>

const AT_THE_SIDE: Arm = { forward: 0.1, out: 0.16, reach: 0.96, elbow: 0.35 }
const ON_THE_FLOOR: Leg = { ahead: 0, up: 0, toes: 0 }

/** At ease, with nothing to do. Every pose starts from here. */
export const standing = (): Stance => ({
  arms: { left: AT_THE_SIDE, right: AT_THE_SIDE },
  legs: { left: ON_THE_FLOOR, right: ON_THE_FLOOR },
  body: { lean: 0, twist: 0, roll: 0, rise: 0 },
  head: { turn: 0, nod: 0, tilt: 0 },
})
