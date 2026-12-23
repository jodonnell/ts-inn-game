import { dayOf, minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import type { GameState, Payment } from "./state"

/*
 * The report on a day is revealed bit by bit: each guest's payment, then their stars
 * one by one, and in the end the money counts up. How far it is follows from how many
 * steps a player can't close it for yet: see `reads` in state.ts.
 */

/** The day on which a guest paid. */
export const dayPaid = (
  { playFrom }: Pick<GameState, "playFrom">,
  { paidAt: step }: Payment,
  config: Config,
): number => dayOf(minutesAt(playStepAt({ step, playFrom }), config), config)

/** What guests paid on this day, in the order they did. */
export const paidOn = (
  state: Pick<GameState, "playFrom" | "payments">,
  day: number,
  config: Config,
): Payment[] =>
  state.payments.filter((each) => dayPaid(state, each, config) === day)

type Paid = Pick<Payment, "amount" | "stars">

/** When each thing is revealed, in steps since the report came. */
export type Ceremony = Readonly<{
  guests: readonly Readonly<{ paysAt: number; starsAt: readonly number[] }>[]
  /** When the money starts to count up, and when all of it is there. */
  countsFrom: number
  shownAt: number
  /** When it can be closed. */
  steps: number
}>

export const ceremonyOf = (
  paid: readonly Paid[],
  { ceremony, closeSteps }: Config,
): Ceremony => {
  const { comesSteps, guestSteps, guestsSteps, countSteps } = ceremony
  const each = Math.min(guestSteps, guestsSteps / Math.max(1, paid.length))
  const guests = paid.map(({ stars }, index) => {
    const at = (share: number) =>
      Math.round(comesSteps + (index + share) * each)
    return {
      paysAt: at(0),
      starsAt: Array.from({ length: stars }, (_, star) =>
        at(ceremony.firstStar + star * ceremony.nextStar),
      ),
    }
  })
  const countsFrom = Math.round(comesSteps + paid.length * each)
  const shownAt = countsFrom + (paid.length > 0 ? countSteps : 0)
  return { guests, countsFrom, shownAt, steps: shownAt + closeSteps }
}

/** As many steps as it takes at the most, however many have paid. */
export const longestCeremony = ({ ceremony, closeSteps }: Config): number =>
  ceremony.comesSteps + ceremony.guestsSteps + ceremony.countSteps + closeSteps

/** What is revealed so far. */
export type Revealed = Readonly<{
  /** How many stars of each guest, or null before they have paid. */
  stars: readonly (number | null)[]
  /** The money counted so far. */
  taken: number
  /** Whether all of it is there. */
  isAllShown: boolean
  canClose: boolean
}>

/** What is revealed to who can't close it for `reads` more steps. */
export const ceremonyAt = (
  paid: readonly Paid[],
  reads: number,
  config: Config,
): Revealed => {
  const { guests, countsFrom, shownAt, steps } = ceremonyOf(paid, config)
  const now = steps - reads
  const isAllShown = now >= shownAt
  const sum = paid.reduce((all, { amount }) => all + amount, 0)
  const share = Math.max(0, now - countsFrom) / config.ceremony.countSteps
  return {
    stars: guests.map(({ paysAt, starsAt }) =>
      now < paysAt ? null : starsAt.filter((at) => now >= at).length,
    ),
    // Fast at first, and slower towards the end
    taken: isAllShown ? sum : Math.floor(sum * (1 - (1 - share) ** 2)),
    ...{ isAllShown, canClose: reads === 0 },
  }
}
