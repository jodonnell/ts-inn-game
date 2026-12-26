import { lerp } from "@/src/shared/render/easing"
import type { Plunging } from "./jobPoses"
import {
  BODY,
  SIDES,
  signOf,
  standing,
  type Arm,
  type Leg,
  type OwnSpot,
  type Side,
  type Stance,
} from "@/src/shared/render/stance"

/*
 * What the poses of people are put together from: arms that reach for something, and one
 * stance mixed with another.
 */

export type Moment = Readonly<{
  /** The picture's time. */
  seconds: number
  /** With reduced motion, poses are held still. */
  isCalm: boolean
  /** The middle of what they work on, in their own space: on the floor, or so high up. */
  job?: Readonly<{ x: number; z: number; y?: number }> | null
  /** The hand that does it, if only one does. */
  hand?: Side
  /** How far someone has come who is waking up, from 0 to 1. */
  share?: number
}>

/** The arm whose hand is at a spot beside the body, or as near as it gets. */
export const armTowards = (side: Side, spot: OwnSpot, elbow = 0.4): Arm => {
  const { shoulder, arm } = BODY
  const out = signOf(side) * spot.x - shoulder.x
  const up = spot.y - shoulder.y
  const far = Math.hypot(out, up, spot.z)
  return {
    forward: Math.atan2(spot.z, -up),
    out: Math.asin(out / far),
    reach: Math.min(1, far / (arm.upper + arm.lower)),
    elbow,
  }
}

/** The same for someone whose body leans or turns, which takes the arm along. */
export const armTo = (
  { lean, twist, roll, rise }: Stance["body"],
  side: Side,
  spot: OwnSpot,
  elbow?: number,
): Arm => {
  const hip = BODY.hip.y
  const turnBack = (a: number, b: number, angle: number) => [
    a * Math.cos(angle) + b * Math.sin(angle),
    b * Math.cos(angle) - a * Math.sin(angle),
  ]
  // It is turned, then leant and then rolled: undone the other way round.
  const [z, x] = turnBack(spot.z, spot.x, twist)
  const [up, ahead] = turnBack(spot.y - hip - rise, z, lean)
  const [right, high] = turnBack(x, up, roll)
  return armTowards(side, { x: right, y: high + hip, z: ahead }, elbow)
}

/** Goes to and fro between -1 and 1, so many times a second. Calm, it stays at 0. */
export const sway = (
  { seconds, isCalm }: Moment,
  perSecond: number,
  ahead = 0,
) => (isCalm ? 0 : Math.sin(2 * Math.PI * (seconds * perSecond + ahead)))

/** The same names, with numbers some of the way from the one to the other. */
export const mixParts = <
  T extends
    Arm | Leg | Stance["body"] | Stance["head"] | Stance["face"] | Plunging,
>(
  from: T,
  to: T,
  share: number,
): T => {
  const ends = Object.entries(to) as [keyof T, number][]
  return Object.fromEntries(
    ends.map(([name, end]) => [name, lerp(from[name] as number, end, share)]),
  ) as T
}

export const bothArms = (
  body: Stance["body"],
  spotOf: (side: Side) => OwnSpot,
  elbow?: number,
) => ({
  left: armTo(body, "left", spotOf("left"), elbow),
  right: armTo(body, "right", spotOf("right"), elbow),
})
/** One foot a little ahead, to stand firm on. */
export const braced = (apart: number): Stance["legs"] => ({
  left: { ahead: apart, up: 0, toes: 0 },
  right: { ahead: -apart, up: 0, toes: 0 },
})

export const stand = standing

/** Where a job is when there is none, as in the line-up. */
export const AHEAD: NonNullable<Moment["job"]> = { x: 0, z: 0.8 }

/** Any number of sides, for arms and legs. */
export const mixSides = <T extends Arm | Leg>(
  one: Readonly<Record<Side, T>>,
  other: Readonly<Record<Side, T>>,
  share: number,
) => {
  const [left, right] = SIDES.map((side) =>
    mixParts(one[side], other[side], share),
  )
  return { left, right }
}
