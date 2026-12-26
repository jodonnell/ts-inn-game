import type { Config, ExtraId } from "./config"
import { daysHeld, holdsOn, turnedOn } from "./extras"
import { seedRandom } from "./random"
import type { GameState } from "./state"

/*
 * Lyle the handyman is hired in the shop by the day, for all players, and let go there. As
 * with what Sally is paid more for (extras.ts), either holds from the next day on, and he
 * costs nothing until the evening of the first day that he is hired for. What he does is in
 * handyman.ts. There is nothing of him in the state until he is hired for the first time.
 */

export const LYLE = "lyle" as const

/** What is picked in the shop to hire him, and to let him go. */
export type HireId = typeof LYLE | `end:${typeof LYLE}`
export const LETS_GO = `end:${LYLE}` as const

/** What Sally has an opinion on as it changes: see grumbling.ts. */
export type TellId = ExtraId | typeof LYLE

/** The days as of which such a thing holds, and doesn't any more, by turns. */
export const daysOfTell = (
  { extras, handyman }: Pick<GameState, "extras" | "handyman">,
  id: TellId,
): readonly number[] => (id === LYLE ? handyman?.hired : extras[id]) ?? []

type Hiring = Pick<GameState, "handyman">

/** Whether he is hired for a day, as far as it is agreed by now. */
export const isHiredOn = ({ handyman }: Hiring, day: number): boolean =>
  holdsOn(handyman?.hired ?? [], day)

/** Whether a day is the first without him, after one or more with him. */
export const isJustLetGo = (state: Hiring, day: number): boolean =>
  (state.handyman?.hired.includes(day) ?? false) && !isHiredOn(state, day)

/** Him once he is hired on the evening of a day, or let go if he was. */
export const changeHire = (
  { handyman, maid }: Pick<GameState, "handyman" | "maid">,
  day: number,
): NonNullable<GameState["handyman"]> => {
  // Any seed will do that isn't Sally's, so that nothing else is drawn in another way.
  const him = handyman ?? {
    ...{ hired: [], random: seedRandom(~maid.random - 1), day },
  }
  return { ...him, hired: turnedOn(him.hired, day) }
}

/** What he costs on a day on which he is hired and paid. */
export const hireCostOn = (
  { handyman }: Hiring,
  day: number,
  { handyman: { perDay }, stories: { sally } }: Config,
): number => perDay + (day >= (handyman?.raised ?? Infinity) ? sally.raise : 0)

/** What he is paid for a day. */
export const hirePayOn = (
  state: Hiring,
  day: number,
  config: Config,
): number =>
  isHiredOn(state, day) && !state.handyman?.unpaid?.includes(day)
    ? hireCostOn(state, day, config)
    : 0

/** And for all days until this one, and with it. */
export const hirePayUntil = (
  state: Hiring,
  day: number,
  { handyman, stories: { sally } }: Config,
): number => {
  const { hired = [], unpaid = [], raised } = state.handyman ?? {}
  const without = unpaid.filter((each) => each <= day).length
  const withMore =
    raised === undefined || raised > day
      ? 0
      : daysHeld(hired, day) - daysHeld(hired, raised - 1)
  return (
    handyman.perDay * (daysHeld(hired, day) - without) + sally.raise * withMore
  )
}
