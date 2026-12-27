import type { Point } from "@/src/shared/sim/places"
import { chance } from "../yard/chance"
import type { Surroundings } from "../yard/foes"
import {
  along,
  farBetween,
  slide,
  TURN,
  turned,
  wayOf,
  wayTo,
} from "../yard/geometry"
import { wayRound } from "../yard/paths"
import type { Foe } from "../yard/state"
import { RAID } from "./numbers"

/* How those who are out there go somewhere, and look about. */

const { foes: FEEL } = RAID

/** They turn, a little in each step. */
export const turning = <T extends Foe>(foe: T, to: number): T => {
  const by = turned(foe.way, to)
  if (by === 0) return foe
  const { turns } = FEEL
  return {
    ...foe,
    way: wayOf(foe.way + Math.max(-turns, Math.min(turns, by))),
  }
}

export const walks = <T extends Foe>(
  foe: T,
  to: Point,
  speed: number,
  { arena, numbers }: Surroundings,
  way = wayTo(foe, to),
): T => {
  const { radius } = numbers.foes[foe.kind]
  const by = along(way, Math.min(speed, Math.ceil(farBetween(foe, to))))
  return { ...turning(foe, way), ...slide(arena, foe, by, radius) }
}
export const walksRound = <T extends Foe>(
  foe: T,
  to: Point,
  speed: number,
  around: Surroundings,
): T => {
  const { arena, numbers } = around
  const { radius } = numbers.foes[foe.kind]
  return walks(foe, to, speed, around, wayRound(arena, foe, to, radius))
}

/** They look this way and that. */
export const lookingAbout = <T extends Foe>(
  foe: T,
  id: string,
  around: Surroundings,
): T => {
  const { seed, now } = around
  const slot = Math.floor(now / 16)
  return turning(foe, chance(seed, `${id} looks`, slot, TURN))
}
