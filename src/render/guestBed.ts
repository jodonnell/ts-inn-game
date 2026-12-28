import { CONFIG, type Config } from "@/src/sim/config"
import type { Place } from "@/src/sim/world"
import { mix } from "./acting"
import { smooth } from "@/src/shared/render/easing"
import type { Moment } from "./limbs"
import {
  mixLying,
  nearTurn,
  offFeet,
  upright,
  type InBed,
  type Lying,
} from "./lying"
import { poseAt } from "./poses"
import { toSpace } from "@/src/shared/render/space"
import { BODY, HEAD, standing, type OwnSpot } from "@/src/shared/render/stance"

/*
 * How guests lie in their beds, sit up there, and get in and out.
 */

/**
 * Where hips are in a bed, from its north-west corner: lying, and sitting on its
 * edge.
 */
const SPOTS = {
  lie: { x: 0.5, y: 0.69, z: 1.22 },
  sit: { x: 0.84, y: 0.66, z: 1.36 },
}

/** How far south the chin is of who lies with their hips here, and bent so far. */
const chinOf = (hip: OwnSpot, lean: number) =>
  hip.z - (HEAD.y - HEAD.radius - BODY.hip.y) * Math.cos(lean)

/** How far south of the middle of a guest's bed the hips of who sleeps in it are. */
const GUEST_HIPS = 0.22

/** How a guest lies who is asleep in bed, with their place in the middle of it. */
export const asleepAt = (
  place: Place,
  moment: Moment,
  config: Config = CONFIG,
): InBed => {
  const { x, z } = toSpace(place, 0, config)
  const hip = { x, y: SPOTS.lie.y, z: z + GUEST_HIPS }
  const stance = offFeet(poseAt("asleep", moment))
  const { lean } = stance.body
  return {
    lying: { hip, turn: 0, tip: -Math.PI / 2, stance },
    cover: { hem: chinOf(hip, lean), under: 1, hip, lean },
  }
}

/** How long someone who was woken shouts, in seconds, while they shake a fist. */
const SHOUTS = 1.6

/**
 * How a guest sits up in bed who is awake, where `asleepAt` would have them lie.
 * `since` is how many seconds ago they last shouted, if they were woken, and
 * `reads` how far they have taken up their phone instead, from 0 to 1.
 */
export const sittingUpAt = (
  place: Place,
  { since = Infinity, reads = 0 }: Readonly<{ since?: number; reads?: number }>,
  moment: Moment,
  config: Config = CONFIG,
): InBed => {
  const { lying, cover } = asleepAt(place, moment, config)
  const { hip } = lying
  const share = smooth(since / 0.15) * smooth((SHOUTS - since) / 0.3)
  const upset = poseAt("sitUp", { ...moment, share })
  const reading = poseAt("readInBed", moment)
  const stance = offFeet(mix(upset, reading, smooth(reads)))
  const { lean } = stance.body
  return {
    lying: { ...lying, stance },
    // Down to the lap
    cover: { ...cover, hem: hip.z + 0.2, lean },
  }
}

/** How a guest is who has sat up so far, from 0 to 1. */
export const risingTo = (from: Lying, to: Lying, share: number): Lying =>
  mixLying(from, to, smooth(share))

/** How long a guest takes to get into bed. */
export const TO_BED_SECONDS = 1.2
/** When they sit on its edge, as a share of that. */
const SAT_DOWN = 0.45
/** When they have lain down so far that the quilt is over them. */
export const COVERED = 0.82

/**
 * A guest who gets into bed: from beside it to its edge, where they sit with
 * their back to it, and from there to how they lie.
 */
export const goingToBed = (
  from: Lying,
  to: Lying,
  share: number,
  moment: Moment,
): Lying => {
  const { lie, sit } = SPOTS
  /** The side of the bed that they come from: -1 for its left. */
  const side = from.hip.x < to.hip.x ? -1 : 1
  const turn = (side * Math.PI) / 2
  const sitting: Lying = {
    hip: {
      x: to.hip.x + side * (sit.x - lie.x),
      y: sit.y,
      z: to.hip.z + sit.z - lie.z,
    },
    ...{ turn, tip: 0, stance: poseAt("perch", moment) },
  }
  if (share >= SAT_DOWN) {
    const laid = smooth((share - SAT_DOWN) / (1 - SAT_DOWN))
    return mixLying(sitting, to, laid)
  }
  const near = nearTurn(from.turn, turn)
  return mixLying({ ...from, turn: near }, sitting, smooth(share / SAT_DOWN))
}

/** A guest who gets out of bed to stand beside it, with their back to it. */
export const gettingOutOfBed = (
  from: Lying,
  beside: Readonly<{ x: number; z: number }>,
  share: number,
  moment: Moment,
): Lying => {
  const turn = beside.x < from.hip.x ? -Math.PI / 2 : Math.PI / 2
  const stand = upright(beside, turn, standing())
  return goingToBed(stand, from, 1 - share, moment)
}
