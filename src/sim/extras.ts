import type { Config, AnyExtraId } from "./config"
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
export const extrasIn = ({ maid }: Config): readonly AnyExtraId[] =>
  Object.keys(maid.extras) as AnyExtraId[]

/** As a game starts. */
export const NO_EXTRAS: GameState["extras"] = {
  fullDays: [],
  coffeeBreaks: [],
}

/** What is picked in the shop to take one back. */
export type EndId = `end:${AnyExtraId}`
export const endIdOf = (id: AnyExtraId): EndId => `end:${id}`

/** Whether she has one on a day, as far as it is agreed by now. */
export const hasExtraOn = (
  { extras }: Extras,
  id: AnyExtraId,
  day: number,
): boolean => (extras[id] ?? []).filter((from) => from <= day).length % 2 === 1

/**
 * The same once one is agreed on in the evening of a day, or taken back if it was. If that
 * is done again on the same evening, it is as if nothing had been.
 */
export const changeExtra = (
  { extras }: Extras,
  id: AnyExtraId,
  day: number,
): GameState["extras"] => {
  const next = day + 1
  const days = extras[id] ?? []
  return {
    ...extras,
    [id]: days.includes(next)
      ? days.filter((from) => from !== next)
      : [...days, next],
  }
}

/** On how many days she has had one, with this day. */
const daysWith = ({ extras }: Extras, id: AnyExtraId, day: number): number =>
  (extras[id] ?? []).reduce((sum, from, i) => {
    const since = Math.max(0, day + 1 - from)
    return i % 2 === 0 ? sum + since : sum - since
  }, 0)

/** What she is paid for a day. */
export const wageOn = (state: Extras, day: number, config: Config): number => {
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
  const { wage, firstDay, extras } = config.maid
  return extrasIn(config).reduce(
    (sum, id) => sum + extras[id].perDay * daysWith(state, id, day),
    wage * Math.max(0, day + 1 - firstDay),
  )
}
