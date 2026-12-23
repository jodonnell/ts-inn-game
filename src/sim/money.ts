import type { Config } from "./config"
import type { GameState, Payment } from "./state"

/*
 * What the inn has: all that guests have paid, less what has been spent. The mortgage
 * is due each evening. What there isn't enough for is added to the next day's.
 */

/** The money in some payments. */
export const sumOf = (payments: readonly Payment[]): number =>
  payments.reduce((sum, { amount }) => sum + amount, 0)

/** What there is to spend. */
export const moneyOf = ({
  payments,
  spent,
}: Pick<GameState, "payments" | "spent">): number =>
  sumOf(payments) - spent.mortgage - spent.shop

/** What there is to pay on an evening. */
export type Mortgage = Readonly<{
  /** For that day alone, and what is left from those before it. */
  today: number
  before: number
  /** Both together, less what has been paid already. */
  due: number
  /** As much of it as there is money for, and what is left then. */
  pays: number
  left: number
}>

/** The mortgage on the evening of a day, counted as `dayOf` does. */
export const mortgageOf = (
  state: Pick<GameState, "payments" | "spent">,
  day: number,
  { mortgage: { perDay } }: Config,
): Mortgage => {
  const due = Math.max(0, perDay * (day + 1) - state.spent.mortgage)
  const today = Math.min(perDay, due)
  const pays = Math.min(due, moneyOf(state))
  return { today, before: due - today, due, pays, left: due - pays }
}

/** The same once it is paid, as far as there is money. */
export const payMortgage = <T extends Pick<GameState, "payments" | "spent">>(
  state: T,
  day: number,
  config: Config,
): T => {
  const { pays } = mortgageOf(state, day, config)
  const { spent } = state
  return { ...state, spent: { ...spent, mortgage: spent.mortgage + pays } }
}
