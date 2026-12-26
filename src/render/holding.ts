import { lerp, lerpSpot, smooth } from "@/src/shared/render/easing"
import {
  armTo,
  armTowards,
  bothArms,
  braced,
  mixParts,
  sway,
  type Moment,
} from "./limbs"
import { signOf, standing, type Stance } from "@/src/shared/render/stance"

/*
 * How people hold a laptop and a cup of coffee, whatever else they do.
 */

/** Where a shut laptop is under the left arm of who stands: its middle. */
export const UNDER_ARM = { x: 0.225, y: 0.55, z: 0.05 }
/** That arm, down its outer side with the hand under its edge. */
export const CARRYING = armTowards(
  "left",
  { x: UNDER_ARM.x + 0.05, y: UNDER_ARM.y - 0.13, z: UNDER_ARM.z + 0.02 },
  0.6,
)

/** The hand of someone who fills a cup there, */
const FILLED_AT = { x: -0.06, y: 0.6, z: 0.47 }
/** and how far they lean over for that. */
const FILLS_LEANING = 0.3
/** At the coffee machine: a cup held to it, and the other hand on the cupboard. */
export const fillCup = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = {
    lean: FILLS_LEANING + 0.01 * breath,
    twist: 0.1,
    roll: 0,
    rise: 0,
  }
  return {
    ...standing(),
    arms: {
      left: armTo(body, "left", { x: 0.19, y: 0.57, z: 0.36 }, 0.5),
      right: armTo(body, "right", FILLED_AT, 0.5),
    },
    legs: braced(0.05),
    body,
    head: { turn: -0.05, nod: 0.2 + 0.02 * breath, tilt: 0 },
  }
}

/** Someone who holds themselves like this, but has both hands on a cart before them. */
export const withCart = (stance: Stance): Stance => ({
  ...stance,
  arms: bothArms(
    stance.body,
    (side) => ({ x: signOf(side) * 0.17, y: 0.66, z: 0.42 }),
    0.5,
  ),
})

/** Where a cup is from the hand that holds it: its underside. */
export const CUP_AT = { x: 0.02, y: -0.03, z: 0.06 }
/** One goes to their mouth every so many seconds, and stays there for some. */
const SIPS = { first: 0.8, every: 4.2, for: 1.5 }
/** A cup goes all the way up or down in so many seconds. */
export const LIFT_CUP = 0.45

/**
 * Whether a cup is at their mouth, or on its way there, so many seconds after they
 * have sat down with it.
 */
export const isSippingAt = (seconds: number): boolean =>
  seconds >= SIPS.first && (seconds - SIPS.first) % SIPS.every < SIPS.for

/**
 * Someone who holds themselves like this, and has a cup in their right hand so far,
 * which goes to their mouth by `sip`. It comes from the machine by `fills`.
 */
export const withCup = (
  stance: Stance,
  { share, sip, fills }: Readonly<Record<"share" | "sip" | "fills", number>>,
): Stance => {
  if (share === 0) return stance
  const { arms, head } = stance
  // They lean over to it, or don't reach that far.
  const lean = Math.max(stance.body.lean, FILLS_LEANING)
  const body = mixParts(stance.body, { ...stance.body, lean }, fills)
  const low = { x: -0.24, y: 0.6 + body.rise, z: 0.24 }
  const held = armTo(body, "right", lerpSpot(low, FILLED_AT, fills), 0.6)
  // The head goes along with the chest, and so does this.
  const raised = armTowards("right", { x: -0.09, y: 0.94, z: 0.25 }, 0.9)
  const right = mixParts(held, raised, sip)
  const nod = lerp(head.nod, 0.02, share * sip)
  return {
    ...{ ...stance, body },
    arms: {
      left: arms.left,
      right: mixParts(arms.right, right, smooth(share)),
    },
    head: { turn: head.turn * (1 - share * sip), nod, tilt: head.tilt },
  }
}
