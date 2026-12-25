import { MINUTES_PER_DAY } from "./clock"
import type { Config } from "./config"
import { isUpForMouse } from "./mice"
import type { Guest } from "./state"

/*
 * What is left of a party the day after. Whoever comes back from one is worn out,
 * and until the afternoon has a hangover: they sleep all of it off, walk slowly,
 * and want quiet even more than others.
 */

/** What a party makes of somebody: they are worn out, and will feel it. */
export const afterParty = (
  { tired }: Guest,
  now: number,
  { tiredness }: Config,
): Pick<Guest, "tired" | "hungover"> => ({
  tired: { ...tired, level: tiredness.full, at: Math.floor(now) },
  hungover: true,
})

/** Whether a hangover lasts at this time, in minutes since the game's first midnight. */
export const isHangoverTime = (now: number, { hangover }: Config): boolean =>
  now % MINUTES_PER_DAY < hangover.until

/** A guest without their hangover, once it is over. */
export const soberedUp = (guest: Guest, now: number, config: Config): Guest => {
  if (!guest.hungover || isHangoverTime(now, config)) return guest
  const { hungover: _, ...sober } = guest
  void _
  return sober
}

/**
 * How far a guest walks in a step. It is less for who is drunk, and less still
 * with a hangover, which comes only once they are back in their room. A mouse has
 * them forget it, and run.
 */
export const paceOf = (
  { hungover, tipsy, doing, bitten, plan }: Guest,
  { guestSpeed, hangover, panic, singing, porter }: Config,
): number => {
  // From the goose they run too.
  if (bitten) return panic.speed
  if (plan === "toPhone") return porter.speed
  if (tipsy) return singing.speed
  if (isUpForMouse(doing)) return panic.speed
  return hungover ? hangover.speed : guestSpeed
}
