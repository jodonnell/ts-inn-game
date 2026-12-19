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
} from "./stance"
import { strideOf, walkAt } from "./stride"

/*
 * What people's bodies do about what they are doing. Each pose is a function of
 * the picture's time alone, so it looks the same to everyone who plays. They run
 * into one another, but walking drops them at once: nobody waits for a movement.
 *
 * A new pose is one more entry in `POSES`. `?poses` shows it along with the rest.
 */

type Moment = Readonly<{
  /** The picture's time. */
  seconds: number
  /** With reduced motion, poses are held still. */
  isCalm: boolean
}>

/** The arm whose hand is at a spot beside the body, or as near as it gets. */
export const armTowards = (side: Side, spot: OwnSpot, elbow = 0.4): Arm => {
  const { shoulder, arm } = BODY
  const out = signOf(side) * spot.x - shoulder.x
  const up = spot.y - shoulder.y
  const far = Math.hypot(out, up, spot.z)
  return {
    forward: Math.asin(spot.z / far),
    out: Math.atan2(out, -up),
    reach: Math.min(1, far / (arm.upper + arm.lower)),
    elbow,
  }
}

/** Goes to and fro between -1 and 1, so many times a second. Calm, it stays at 0. */
const sway = ({ seconds, isCalm }: Moment, perSecond: number, ahead = 0) =>
  isCalm ? 0 : Math.sin(2 * Math.PI * (seconds * perSecond + ahead))

const smooth = (share: number) => {
  const s = Math.min(1, Math.max(0, share))
  return s * s * (3 - 2 * s)
}

const stand = standing

/** Turns are taken in a conversation: a few words, and then a nod or two. */
export const TURN_SECONDS = 4.8
const talk = (moment: Moment): Stance => {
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
  }
}

/** Bent over something in front of them, with both hands at it. */
const work = (moment: Moment): Stance => {
  const rub = sway(moment, 1.5)
  const handAt = (side: Side) =>
    armTowards(
      side,
      { x: signOf(side) * 0.13, y: 0.6, z: 0.3 + signOf(side) * 0.06 * rub },
      0.7,
    )
  return {
    ...standing(),
    arms: { left: handAt("left"), right: handAt("right") },
    body: { lean: 0.42, twist: 0.06 * rub, roll: 0, rise: -0.05 },
    head: { turn: 0, nod: 0.12, tilt: 0.04 * rub },
  }
}

const POSES = { stand, talk, work } as const satisfies Record<
  string,
  (moment: Moment) => Stance
>
export type PoseName = keyof typeof POSES
export const POSE_NAMES = Object.keys(POSES) as PoseName[]

export const poseAt = (pose: PoseName, moment: Moment): Stance =>
  POSES[pose](moment)

/** A key is held up beside the head, clear of the body, for everyone to see. */
const HOLDING = armTowards("left", { x: 0.37, y: 1.02, z: 0 }, 0.2)

/** The same names, with numbers some of the way from the one to the other. */
const mixParts = <T extends Arm | Leg | Stance["body"] | Stance["head"]>(
  from: T,
  to: T,
  share: number,
): T => {
  const ends = Object.entries(to) as [keyof T, number][]
  return Object.fromEntries(
    ends.map(([name, end]) => {
      const start = from[name] as number
      return [name, start + (end - start) * share]
    }),
  ) as T
}

const mix = (from: Stance, to: Stance, share: number): Stance => {
  if (share >= 1) return to
  const mixSides = <T extends Arm | Leg>(
    one: Readonly<Record<Side, T>>,
    other: Readonly<Record<Side, T>>,
  ) => ({
    left: mixParts(one.left, other.left, share),
    right: mixParts(one.right, other.right, share),
  })
  return {
    arms: mixSides(from.arms, to.arms),
    legs: mixSides(from.legs, to.legs),
    body: mixParts(from.body, to.body, share),
    head: mixParts(from.head, to.head, share),
  }
}

/** What someone is doing, as far as it can be seen. */
export type Doing = Readonly<{
  pose: PoseName
  /** The hand with a key in it. */
  carrying: Side | null
  isWalking: boolean
  /** How many tiles they have come, ever. It only counts while they walk. */
  walked: number
  /** How fast they walk, in tiles a second. */
  pace: number
  /** How many seconds ahead of others they are, so that not all move as one. */
  beat: number
}>

/** How many seconds it takes to go into another pose, and to get going. */
const SETTLE = 0.25
const GET_GOING = 0.12
/** And to lift or lower a key. */
const LIFT = 0.18

export type Actor = Readonly<{
  /**
   * How they hold themselves in the picture of this time. It has to be asked
   * for every picture, as it goes on from the one before.
   */
  act: (doing: Doing, seconds: number, isCalm: boolean) => Stance
}>

export const createActor = (): Actor => {
  let now: PoseName | "walk" | undefined
  /** When that started, and how they were, but for what they carry. */
  let since = -Infinity
  let from = standing()
  let shown = from
  let last = -Infinity
  /** Where they last stood, in tiles. */
  let stood = 0
  /** How far each hand is lifted with a key, from 0 to 1. */
  const lifted = { left: 0, right: 0 }

  return {
    act(doing, seconds, isCalm) {
      const { pose, carrying, isWalking, walked, pace, beat } = doing
      const isFirst = now === undefined
      // It can jump, as when another window's game is picked up again.
      const passed = isFirst || seconds < last ? Infinity : seconds - last
      const doingNow = isWalking ? "walk" : pose
      if (doingNow !== now) {
        since = last
        from = isWalking ? standing() : shown
        now = doingNow
      }
      if (passed === Infinity) since = -Infinity
      last = seconds
      const share = (time: number) => smooth((seconds - since) / time)

      if (isWalking) {
        const walk = walkAt((walked - stood) / strideOf(pace), pace, isCalm)
        // Feet are right from the first step.
        shown = { ...mix(from, walk, share(GET_GOING)), legs: walk.legs }
      } else {
        stood = walked
        const moment = { seconds: seconds + beat, isCalm }
        shown = mix(from, poseAt(pose, moment), share(SETTLE))
      }

      const arms = { ...shown.arms }
      for (const side of SIDES) {
        const step = passed / LIFT
        lifted[side] =
          carrying === side
            ? Math.min(1, lifted[side] + step)
            : Math.max(0, lifted[side] - step)
        const up = smooth(lifted[side])
        if (up === 1) arms[side] = HOLDING
        else if (up > 0) arms[side] = mixParts(arms[side], HOLDING, up)
      }
      return { ...shown, arms }
    },
  }
}
