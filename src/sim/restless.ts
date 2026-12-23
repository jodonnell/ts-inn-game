import { minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import { levelAt, minutesWithin } from "./meters"
import { numberIn } from "./random"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"

/*
 * How much guests want to get out of their room. That is a meter which rises while
 * they are up in it, at a rate of their own: faster by day, and most in the evening.
 * It falls while they are anywhere else, or asleep. What they do about it is in
 * routine.ts.
 */

type Someone = Pick<Guest, "plan" | "abed" | "restless">

/** Whether somebody is up in their room, where it gets on their nerves. */
const isIndoors = ({ plan, abed }: Someone): boolean => plan === "stay" && !abed

/** The guests as the game starts, or as they come, each with a rate of their own drawn for good. */
export const settleRestless = (
  guests: readonly Guest[],
  drawnBefore: number,
  { restless }: Config,
): Readonly<{ guests: readonly Guest[]; random: number }> => {
  let random = drawnBefore
  const settled = guests.map((guest): Guest => {
    const rises = numberIn(restless.rises, random)
    random = rises.random
    return { ...guest, restless: { ...guest.restless, rises: rises.value } }
  })
  return { guests: settled, random }
}

/** How much somebody wants to get out, from nothing on, if they go on as they are. */
export const restlessnessAt = (
  guest: Someone,
  now: number,
  { restless: { full, falls, byDay, evening } }: Config,
): number => {
  const { restless } = guest
  if (!isIndoors(guest))
    return levelAt({ ...restless, falls, isFalling: true }, now, full)
  const { at } = restless
  const until = Math.floor(now)
  const more = [byDay, evening].reduce(
    (sum, { adds, ...range }) => sum + adds * minutesWithin(range, at, until),
    levelAt(restless, now, full),
  )
  return Math.min(full, more)
}

/**
 * The guests at the end of a step. The meter of each who has left their room in it, or
 * come back, or gone to sleep or got up there, goes the other way from now on.
 */
export const turnRestless = (
  before: readonly Guest[],
  { step, playFrom, guests }: Pick<GameState, "step" | "playFrom" | "guests">,
  config: Config,
): GameState["guests"] => {
  const now = minutesAt(playStepAt({ step, playFrom }), config)
  return shared(
    guests,
    guests.map((guest) => {
      const was = before.find(({ id }) => id === guest.id)
      if (!was || isIndoors(was) === isIndoors(guest)) return guest
      const { rises } = guest.restless
      const level = restlessnessAt(was, now, config)
      return { ...guest, restless: { level, at: Math.floor(now), rises } }
    }),
  )
}
