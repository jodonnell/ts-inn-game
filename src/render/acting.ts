import { SIDES, standing, type OwnSpot, type Side } from "./stance"
import type { Stance } from "./stance"
import {
  armTo,
  armTowards,
  mixParts,
  mixSides,
  poseAt,
  smooth,
  type Moment,
  type PoseName,
} from "./poses"
import { strideOf, walkAt } from "./stride"

/*
 * How people go from one pose to another. Poses run into one another, but
 * walking drops them at once: nobody waits for a movement.
 */

/** A key is held up beside the head, clear of the body, for everyone to see. */
const HOLDING = armTowards("left", { x: 0.37, y: 1.02, z: 0 }, 0.2)

export const mix = (from: Stance, to: Stance, share: number): Stance =>
  share >= 1
    ? to
    : {
        arms: mixSides(from.arms, to.arms, share),
        legs: mixSides(from.legs, to.legs, share),
        body: mixParts(from.body, to.body, share),
        head: mixParts(from.head, to.head, share),
        face: mixParts(from.face, to.face, share),
      }

/** A hand on its way to something and back. */
export type Reach = Readonly<{
  side: Side
  spot: OwnSpot
  /** How far out it is: 1 is at the spot, or as near as it gets. */
  share: number
}>

/** What someone is doing, as far as it can be seen. */
export type Doing = Readonly<{
  pose: PoseName
  /** The hand with a key in it. */
  carrying: Side | null
  isWalking: boolean
  /** How many tiles they have come, ever. It only counts while they walk. */
  walked: number
  /** How fast they walk or run, in tiles a second. */
  pace: number
  /** How many seconds ahead of others they are, so that not all move as one. */
  beat: number
  job: NonNullable<Moment["job"]> | null
  /** They only reach out while they stand. */
  reach: Reach | null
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
  /** How far they had walked by the last picture, in tiles. */
  let before = 0
  /**
   * How many strides they have taken since they last stood, and at which pace.
   * They are counted as they come, as those of a runner are longer.
   */
  let strides = 0
  let going = 0
  /** How far each hand is lifted with a key, from 0 to 1. */
  const lifted = { left: 0, right: 0 }

  return {
    act(doing, seconds, isCalm) {
      const { pose, carrying, isWalking, walked, pace, beat, job, reach } =
        doing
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

      const come = walked - before
      before = walked

      if (isWalking) {
        const isOff = strides === 0
        going = isOff
          ? pace
          : going + (pace - going) * Math.min(1, passed / GET_GOING)
        strides += come / strideOf(going)
        const walk = walkAt(strides, going, isCalm)
        // Feet are right from the first step.
        shown = { ...mix(from, walk, share(GET_GOING)), legs: walk.legs }
      } else {
        strides = 0
        const moment = { seconds: seconds + beat, isCalm, job }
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
      if (reach && reach.share > 0 && !isWalking) {
        const { side, spot, share } = reach
        // They lean into it.
        const body = { ...shown.body, lean: shown.body.lean + 0.16 * share }
        arms[side] = mixParts(arms[side], armTo(body, side, spot), share)
        return { ...shown, arms, body }
      }
      return { ...shown, arms }
    },
  }
}
