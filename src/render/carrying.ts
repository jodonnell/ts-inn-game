import type { Guest } from "@/src/sim/state"
import { isAtWork } from "@/src/sim/stays"
import type { Deed } from "./doing"
import { nearing, smooth } from "@/src/shared/render/easing"
import type { Equipped } from "./figurePool"
import { CARRYING, CUP_AT, isSippingAt, LIFT_CUP, withCup } from "./holding"
import { mixParts } from "./limbs"
import type { Stance } from "@/src/shared/render/stance"

/*
 * The laptop and the cup of coffee that guests go about and sit in the lobby with, and the
 * cup that Sally has at the machine.
 */

/** Who goes to work takes their laptop under an arm in so many seconds. */
const TAKE_LAPTOP = 0.25
/** Who has filled a cup takes it up in so many, and lets go of it once it is empty. */
const TAKE_CUP = 0.45
/** How far a cup is tipped at their mouth. */
const TIPPED = 0.55

/** How far what someone has with them is in their hands. It goes on from picture to picture. */
export type Carrying = {
  /** How far one has taken their laptop under an arm, from 0 to 1. */
  carries: number
  /** How far one has taken up their cup of coffee, from 0 to 1. */
  drinks: number
  /** How near it still is to the machine, from 0 to 1. */
  fills: number
  /** Since when they have sat with it, in the picture's time, */
  sitsWithCup: number | undefined
  /** and how far it is on its way to their mouth, from 0 to 1. */
  sips: number
}

export const withNothing = (): Carrying => ({
  ...{ carries: 0, drinks: 0, fills: 0, sips: 0 },
  sitsWithCup: undefined,
})

/** Shows what a guest has with them, or Sally's cup, and has them take it up or put it away. */
export const showCarried = (
  was: Carrying,
  { laptop, notebook, cup }: Equipped,
  /** Nobody else has any of it. */
  guest: Guest | null,
  {
    mug,
    isSeated,
    seconds,
    passed,
    isCalm,
  }: Readonly<{
    /** What Sally does with a cup, if she has one. */
    mug: Deed["cup"]
    /** They sit in the lobby, and have sat down. */
    isSeated: boolean
    /** The picture's time, and how long after the one before it is. */
    seconds: number
    passed: number
    isCalm: boolean
  }>,
) => {
  const over = (time: number) => (isCalm ? 0 : time)
  const hasLaptop = guest !== null && isAtWork(guest)
  if (laptop) {
    laptop.open.visible = hasLaptop && isSeated
    laptop.shut.visible = hasLaptop && !isSeated
  }
  // They put it down for whatever they do in their room or in a seat.
  const hasNotebook =
    guest?.reviews === true && guest.doing === undefined && !hasLaptop
  if (notebook) notebook.visible = hasNotebook
  const isCarrying = (hasLaptop && !isSeated) || hasNotebook
  was.carries = nearing(
    was.carries,
    isCarrying ? 1 : 0,
    passed,
    over(TAKE_LAPTOP),
  )

  const hasCup = guest?.cup !== undefined || mug !== undefined
  if (cup) cup.visible = hasCup
  was.drinks = nearing(was.drinks, hasCup ? 1 : 0, passed, over(TAKE_CUP))
  if (!hasCup || !isSeated) was.sitsWithCup = undefined
  else was.sitsWithCup ??= seconds
  const { sitsWithCup = Infinity } = was
  const isSipping =
    !isCalm &&
    (mug === "sips" ||
      isSippingAt(mug === "holds" ? seconds : seconds - sitsWithCup))
  was.sips = nearing(was.sips, isSipping ? 1 : 0, passed, over(LIFT_CUP))
  // It is taken from where it was filled.
  const isFilling = mug === "fills" || (hasCup && guest?.plan === "atMachine")
  was.fills = nearing(was.fills, isFilling ? 1 : 0, passed, over(LIFT_CUP))
}

/** Someone who holds themselves like this, and has a laptop under an arm so far. */
const withLaptop = (stance: Stance, share: number): Stance => {
  if (share === 0) return stance
  const left = mixParts(stance.arms.left, CARRYING, smooth(share))
  return { ...stance, arms: { ...stance.arms, left } }
}

/** Someone who holds themselves like this, with what they carry. */
export const withCarried = (
  stance: Stance,
  { carries, drinks, sips, fills }: Carrying,
): Stance =>
  withCup(withLaptop(stance, carries), {
    ...{ share: drinks, sip: smooth(sips), fills: smooth(fills) },
  })

/**
 * Puts their cup in the right hand of someone, upright but for a sip, once they hold
 * themselves as they are drawn.
 */
export const placeCup = (
  { mesh, handAt, cup }: Equipped,
  { sips }: Carrying,
) => {
  if (!cup?.visible) return
  mesh.updateWorldMatrix(true, true)
  mesh.worldToLocal(handAt("right", cup.position)).add(CUP_AT)
  cup.rotation.x = -TIPPED * smooth(sips)
}
