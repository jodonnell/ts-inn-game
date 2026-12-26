import { nearing, smooth } from "@/src/shared/render/easing"
import {
  SIDES,
  standing,
  type OwnSpot,
  type Side,
} from "@/src/shared/render/stance"
import type { Stance } from "@/src/shared/render/stance"
import { armTo, armTowards, mixParts, mixSides, type Moment } from "./limbs"
import { poseAt, type PoseName } from "./poses"
import { strideOf, walkAt } from "@/src/shared/render/stride"

/*
 * How people go from one pose to another. Poses run into one another, but
 * walking drops them at once, but for a panic: nobody waits for a movement. Only who gets up walks
 * already as they do, and goes on from there.
 */

/** A key is held up beside the head, clear of the body, for everyone to see. */
const HOLDING = armTowards("left", { x: 0.38, y: 1.01, z: 0 }, 0.2)

/** A tray is held before the belly with both. */
const holdingTray = (side: Side) =>
  armTowards(side, { x: side === "left" ? 0.27 : -0.27, y: 0.6, z: 0.3 }, 0.7)
/** The same with a tray of glasses, which is held up over the counter. */
const GLASSES_UP = 0.36
const holdingGlasses = (side: Side) =>
  armTowards(
    side,
    { x: side === "left" ? 0.24 : -0.24, y: 0.6 + GLASSES_UP, z: 0.3 },
    0.9,
  )
/** Where the middle of its underside is, from their feet, and how far ahead. */
export const TRAY_AT = { up: 0.6, ahead: 0.52, glasses: GLASSES_UP }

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

/** How angry somebody is who lies or sits. All but `turn` is from 0 to 1. */
export type Anger = Readonly<{
  /** How much of it there is. */
  share: number
  /** How much they are startled, and how much they shout. */
  starts: number
  shouts: number
  /** How far to their left who they are angry at is, and whether they twist too. */
  turn: number
  twists: boolean
}>

/** As far as a head and a chest turn. */
const MOST_TURN = { head: 1.15, chest: 0.9 }

/**
 * Someone who lies or sits like this, and is angry at somebody: they look at them,
 * from where they are, with the arms and the face of who stands and is.
 */
export const angered = (
  calm: Stance,
  { share, starts, shouts, turn, twists }: Anger,
  moment: Moment,
): Stance => {
  const [startled, scolding, sullen] = (
    ["jolt", "scold", "cross"] as const
  ).map((pose) => poseAt(pose, moment))
  const { body, head } = calm
  // Between shouts they have their arms crossed.
  const { arms } = sullen
  const within = (most: number, angle: number) =>
    Math.min(most, Math.max(-most, angle))
  const twist = twists ? within(MOST_TURN.chest, turn * 0.6) : 0
  // Arms are alike on both sides. On a chair it is the one on the side they
  // turn to, which is clear of the desk.
  const fist: Side = twists && turn > 0 ? "left" : "right"
  const armOf = (side: Side) => {
    const shouted =
      side === fist
        ? mixParts(arms[side], scolding.arms.right, shouts)
        : arms[side]
    return mixParts(shouted, startled.arms[side], starts)
  }
  const angry: Stance = {
    ...calm,
    arms: { left: armOf("left"), right: armOf("right") },
    body: {
      ...body,
      lean: body.lean - (twists ? 0.16 : 0) - 0.12 * starts,
      twist: body.twist + twist,
    },
    head: { ...head, turn: within(MOST_TURN.head, turn - twist) },
    face: mixParts(
      mixParts(sullen.face, scolding.face, shouts),
      startled.face,
      starts,
    ),
  }
  return share <= 0 ? calm : mix(calm, angry, smooth(share))
}

/** How far up someone pulls their feet who sits, for nobody to run over them. */
const OFF_THE_FLOOR = 0.17

/** Someone who sits like this, and so far throws up their hands and pulls up their legs. */
export const appalled = (
  calm: Stance,
  share: number,
  moment: Moment,
): Stance => {
  if (share <= 0) return calm
  const { arms, face } = poseAt("aghast", moment)
  const { left, right } = calm.legs
  const upped = (leg: Stance["legs"]["left"]) => ({
    ...leg,
    up: leg.up + OFF_THE_FLOOR,
  })
  const stance: Stance = {
    ...{ ...calm, arms, face },
    legs: { left: upped(left), right: upped(right) },
    body: { ...calm.body, lean: calm.body.lean - 0.1 },
  }
  return mix(calm, stance, smooth(share))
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
  /** The hand with a key in it, or both under a tray, or under one of glasses. */
  carrying: Side | "both" | "glasses" | null
  isWalking: boolean
  /** How many tiles they have come, ever. It only counts while they walk. */
  walked: number
  /** How fast they walk or run, in tiles a second. */
  pace: number
  /** How many seconds ahead of others they are, so that not all move as one. */
  beat: number
  job: NonNullable<Moment["job"]> | null
  hand?: Moment["hand"]
  /** They only reach out while they stand. */
  reach: Reach | null
  /** How they were in the picture before, if they got up in it from a bed or a seat. */
  gotUpFrom?: Stance
}>

/** How many seconds it takes to go into another pose, and to get going. */
const SETTLE = 0.25
const GET_GOING = 0.12
/** And to lift or lower a key. */
const LIFT = 0.18

/** What they do with their arms and their face while they walk, too. */
const RUNS_SO: readonly PoseName[] = ["panic", "yowch", "aghast", "sleepwalk"]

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
  /** How many seconds they take to get going. */
  let starts = GET_GOING
  /** When they last got up from a bed or a seat. */
  let upSince = -Infinity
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
  /** What they hold up, or did last, is a tray. */
  let hasTray = false
  let hasGlasses = false

  return {
    act(doing, seconds, isCalm) {
      const { pose, carrying, isWalking, walked, pace, beat, job, reach } =
        doing
      const { gotUpFrom, hand } = doing
      const isFirst = now === undefined
      // It can jump, as when another window's game is picked up again.
      const passed = isFirst || seconds < last ? Infinity : seconds - last
      const doingNow = isWalking ? "walk" : pose
      if (gotUpFrom || doingNow !== now) {
        // They may stand for a moment before they walk on.
        const isUp = gotUpFrom || seconds - upSince < SETTLE
        since = last
        starts = isUp ? SETTLE : GET_GOING
        from = gotUpFrom ?? (isWalking && !isUp ? standing() : shown)
        now = doingNow
      }
      if (gotUpFrom) upSince = seconds
      if (passed === Infinity) since = -Infinity
      last = seconds
      const share = (time: number) => smooth((seconds - since) / time)

      const come = walked - before
      before = walked

      const moment = { seconds: seconds + beat, isCalm, job, hand }
      if (isWalking) {
        const isOff = strides === 0
        going = isOff
          ? pace
          : going + (pace - going) * Math.min(1, passed / GET_GOING)
        strides += come / strideOf(going)
        const usual = walkAt(strides, going, isCalm)
        const walk = RUNS_SO.includes(pose)
          ? { ...poseAt(pose, moment), legs: usual.legs, body: usual.body }
          : usual
        // Feet are right from the first step.
        shown = { ...mix(from, walk, share(starts)), legs: walk.legs }
      } else {
        strides = 0
        shown = mix(from, poseAt(pose, moment), share(SETTLE))
      }

      const arms = { ...shown.arms }
      if (carrying) {
        hasGlasses = carrying === "glasses"
        hasTray = carrying === "both"
      }
      for (const side of SIDES) {
        const to =
          carrying === side || carrying === "both" || carrying === "glasses"
            ? 1
            : 0
        lifted[side] = nearing(lifted[side], to, passed, LIFT)
        const up = smooth(lifted[side])
        const holding = hasGlasses
          ? holdingGlasses(side)
          : hasTray
            ? holdingTray(side)
            : HOLDING
        if (up === 1) arms[side] = holding
        else if (up > 0) arms[side] = mixParts(arms[side], holding, up)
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
