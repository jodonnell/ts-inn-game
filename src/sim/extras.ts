import type { Config, ExtraId } from "./config"
import { isLivingIn } from "./livingIn"
import type { GameState } from "./state"

/*
 * What Sally gets more for than her wage, by the day: such as full days, see maid.ts.
 * Players agree on each in the shop (shop.ts), for all of them, and take it back there.
 * Either holds from the next day on, so what a day that is over cost never changes. What she
 * is paid in all is in money.ts.
 *
 * `extras` in the state has the days as of which each is agreed on, taken back, agreed on
 * again, and so on by turns.
 */

type Extras = Pick<GameState, "extras">

/** Every one there is. */
export const extrasIn = ({ maid }: Config): readonly ExtraId[] =>
  Object.keys(maid.extras) as ExtraId[]

/** As a game starts. */
export const NO_EXTRAS: GameState["extras"] = {
  fullDays: [],
  coffeeBreaks: [],
}

/** What is picked in the shop to take one back. */
export type EndId = `end:${ExtraId}`
export const endIdOf = (id: ExtraId): EndId => `end:${id}`

/** Whether something holds on a day that holds from and until these days by turns. */
export const holdsOn = (days: readonly number[], day: number): boolean =>
  days.filter((from) => from <= day).length % 2 === 1

/**
 * Those days once it is agreed on in the evening of a day, or taken back if it was. If that
 * is done again on the same evening, it is as if nothing had been.
 */
export const turnedOn = (
  days: readonly number[],
  day: number,
): readonly number[] => {
  const next = day + 1
  return days.includes(next)
    ? days.filter((from) => from !== next)
    : [...days, next]
}

/** On how many days it has held, with this day. */
export const daysHeld = (days: readonly number[], day: number): number =>
  days.reduce((sum, from, i) => {
    const since = Math.max(0, day + 1 - from)
    return i % 2 === 0 ? sum + since : sum - since
  }, 0)

/** Whether she has one on a day, as far as it is agreed by now. */
export const hasExtraOn = (
  { extras }: Extras,
  id: ExtraId,
  day: number,
): boolean => holdsOn(extras[id] ?? [], day)

/** The same once one is agreed on in the evening of a day, or taken back if it was. */
export const changeExtra = (
  { extras }: Extras,
  id: ExtraId,
  day: number,
): GameState["extras"] => ({ ...extras, [id]: turnedOn(extras[id] ?? [], day) })

/** What she is paid for a day. */
export const wageOn = (state: Extras, day: number, config: Config): number => {
  if (isLivingIn(config, "sally")) return 0
  const { wage, extras } = config.maid
  return extrasIn(config)
    .filter((id) => hasExtraOn(state, id, day))
    .reduce((sum, id) => sum + extras[id].perDay, wage)
}

/** And for all days until this one, and with it. */
export const wagesUntil = (
  state: Extras,
  day: number,
  config: Config,
): number => {
  if (isLivingIn(config, "sally")) return 0
  const { wage, firstDay, extras } = config.maid
  return extrasIn(config).reduce(
    (sum, id) =>
      sum + extras[id].perDay * daysHeld(state.extras[id] ?? [], day),
    wage * Math.max(0, day + 1 - firstDay),
  )
}
