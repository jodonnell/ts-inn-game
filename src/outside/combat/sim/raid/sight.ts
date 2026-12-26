import type { Point } from "@/src/shared/sim/places"
import { farBetween, turned, wayTo } from "../yard/geometry"
import { houseAt, isOpen, type Ground } from "./ground"
import { RAID } from "./numbers"

export type { Ground } from "./ground"

/*
 * Who sees what: a cone before them, a small circle around them, and the whole of the room
 * they are in, as far as nothing tall stands in between. It is the same for players and for
 * who is after them. What players see is only for the eye, as nothing goes by it.
 */

/** Where somebody looks from, and which way. */
export type Eyes = Point & Readonly<{ aim: number }>

/** How somebody sees. Ways are as in geometry.ts. */
export type Look = Readonly<{
  near: number
  /** The cone, to each side of the middle, and how far. */
  half: number
  far: number
}>

/** Since when somebody has stood still who doesn't. */
export const NEVER_STILL = null

/** How carefully somebody looks who has stood still since then, from 0 to 1. */
export const careOf = (stands: number | null, now: number) => {
  if (stands === null) return 0
  const { stillAfter, stillFor } = RAID.sight
  return Math.min(1, Math.max(0, (now - stands - stillAfter) / stillFor))
}

export const lookOf = (stands: number | null, now: number): Look => {
  const { near, half, far, careful } = RAID.sight
  const share = careOf(stands, now)
  return {
    near,
    half: half + (careful.half - half) * share,
    far: far + (careful.far - far) * share,
  }
}

/** Whether a place is beside somebody or before them, whatever stands in between. */
export const isBefore = (
  eyes: Eyes,
  { near, half, far }: Look,
  to: Point,
): boolean => {
  const away = farBetween(eyes, to)
  if (away <= near) return true
  return away <= far && Math.abs(turned(eyes.aim, wayTo(eyes, to))) <= half
}

/** Whether a player sees a place. */
export const isSeen = (
  ground: Ground,
  eyes: Eyes,
  look: Look,
  to: Point,
): boolean => {
  if (!isBefore(eyes, look, to)) {
    const house = houseAt(ground, eyes)
    if (!house || houseAt(ground, to) !== house) return false
  }
  return isOpen(ground, eyes, to)
}
