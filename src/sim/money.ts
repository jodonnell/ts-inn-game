import type { Config } from "./config"
import type { GameState, Payment } from "./state"

/*
 * What the inn has: all that guests have paid, less what has been spent. The mortgage
 * is due each evening, and before it what Sally is paid for each day from her first on.
 * What there isn't enough for is added to the next day's.
 */

/** What a guest pays who gives so many stars, in whole numbers: more or less than the price. */
export const amountFor = (
  fullPrice: number,
  stars: number,
  { paysPercent }: Config,
): number => Math.round((fullPrice * paysPercent[stars]) / 100)

/** The money in some payments. */
export const sumOf = (payments: readonly Payment[]): number =>
  payments.reduce((sum, { amount }) => sum + amount, 0)

/** What there is to spend. */
export const moneyOf = ({
  payments,
  spent,
}: Pick<GameState, "payments" | "spent">): number =>
  sumOf(payments) - spent.mortgage - spent.shop - spent.wages

/** What there is to pay for one thing on an evening. */
export type Bill = Readonly<{
  /** For that day alone, and what is left from those before it. */
  today: number
  before: number
  /** Both together, less what has been paid already. */
  due: number
  /** As much of it as there is money for, and what is left then. */
  pays: number
  left: number
}>

type Money = Pick<GameState, "payments" | "spent">

/** What is due after so many days at so much each, of which some has been paid. */
const billOf = (
  days: number,
  perDay: number,
  paid: number,
  money: number,
): Bill => {
  const due = Math.max(0, perDay * days - paid)
  const today = Math.min(perDay, due)
  const pays = Math.min(due, money)
  return { today, before: due - today, due, pays, left: due - pays }
}

/** What Sally is owed on the evening of a day, counted as `dayOf` does. */
export const wagesOf = (
  state: Money,
  day: number,
  { maid: { wage, firstDay } }: Config,
): Bill =>
  billOf(
    Math.max(0, day + 1 - firstDay),
    ...([wage, state.spent.wages, moneyOf(state)] as const),
  )

/** The mortgage on that evening, for which there is what she leaves. */
export const mortgageOf = (state: Money, day: number, config: Config): Bill =>
  billOf(
    day + 1,
    ...([config.mortgage.perDay, state.spent.mortgage] as const),
    moneyOf(state) - wagesOf(state, day, config).pays,
  )

/** What Sally is owed and the mortgage, as one bill. */
export const eveningBill = (
  state: Money,
  day: number,
  config: Config,
): Bill => {
  const wages = wagesOf(state, day, config)
  const mortgage = mortgageOf(state, day, config)
  return {
    today: wages.today + mortgage.today,
    before: wages.before + mortgage.before,
    due: wages.due + mortgage.due,
    pays: wages.pays + mortgage.pays,
    left: wages.left + mortgage.left,
  }
}

/** The same once both are paid, as far as there is money. */
export const payEvening = <T extends Money>(
  state: T,
  day: number,
  config: Config,
): T => {
  const { spent } = state
  const wages = spent.wages + wagesOf(state, day, config).pays
  const mortgage = spent.mortgage + mortgageOf(state, day, config).pays
  return { ...state, spent: { ...spent, wages, mortgage } }
}
