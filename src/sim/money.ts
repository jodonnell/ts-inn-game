import type { Config } from "./config"
import { wageOn, wagesUntil } from "./extras"
import type { GameState, Payment } from "./state"

/*
 * What the inn has: all that guests have paid, less what has been spent. The mortgage
 * is due each evening, and before it what Sally is paid for each day from her first on, and
 * what the health inspector has fined the inn: see inspector.ts.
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
  sumOf(payments) -
  spent.mortgage -
  spent.shop -
  spent.wages -
  (spent.fines ?? 0)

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

type Money = Pick<GameState, "payments" | "spent" | "extras" | "inspections">

/**
 * What is due on a day that costs so much, and on all until then so much together, of
 * which some has been paid.
 */
const billOf = (
  ofDay: number,
  inAll: number,
  paid: number,
  money: number,
): Bill => {
  const due = Math.max(0, inAll - paid)
  const today = Math.min(ofDay, due)
  const pays = Math.min(due, money)
  return { today, before: due - today, due, pays, left: due - pays }
}

/** What Sally is owed on the evening of a day, counted as `dayOf` does. */
export const wagesOf = (state: Money, day: number, config: Config): Bill =>
  billOf(
    wageOn(state, day, config),
    wagesUntil(state, day, config),
    ...([state.spent.wages, moneyOf(state)] as const),
  )

/** The fine of a day, and those before it, for which there is what she leaves. */
export const fineOf = (state: Money, day: number, config: Config): Bill => {
  const sum = (isDue: (on: number) => boolean) =>
    state.inspections.reduce(
      (all, { day, fine }) => (isDue(day) ? all + fine : all),
      0,
    )
  return billOf(
    sum((on) => on === day),
    sum((on) => on <= day),
    state.spent.fines ?? 0,
    moneyOf(state) - wagesOf(state, day, config).pays,
  )
}

/** On how many days until this one, and with it, the mortgage has climbed. */
const climbsUntil = (day: number, { mortgage: { climbsFrom } }: Config) =>
  Math.max(0, day + 1 - climbsFrom)

/** The mortgage for one day alone. */
export const mortgageOn = (day: number, config: Config): number => {
  const { perDay, climbs } = config.mortgage
  return perDay + climbs * climbsUntil(day, config)
}

/** And for all days from the first one until this one. */
const mortgageUntil = (day: number, config: Config): number => {
  const { perDay, climbs } = config.mortgage
  const times = climbsUntil(day, config)
  // 1 + 2 + 3 and so on, as each climb is still there on the days after it
  return perDay * (day + 1) + (climbs * times * (times + 1)) / 2
}

/** The mortgage on that evening, for which there is what those two leave. */
export const mortgageOf = (state: Money, day: number, config: Config): Bill =>
  billOf(
    mortgageOn(day, config),
    mortgageUntil(day, config),
    state.spent.mortgage,
    moneyOf(state) -
      wagesOf(state, day, config).pays -
      fineOf(state, day, config).pays,
  )

/** What Sally is owed, any fine and the mortgage, as one bill. */
export const eveningBill = (
  state: Money,
  day: number,
  config: Config,
): Bill => {
  const wages = wagesOf(state, day, config)
  const fine = fineOf(state, day, config)
  const mortgage = mortgageOf(state, day, config)
  return {
    today: wages.today + fine.today + mortgage.today,
    before: wages.before + fine.before + mortgage.before,
    due: wages.due + fine.due + mortgage.due,
    pays: wages.pays + fine.pays + mortgage.pays,
    left: wages.left + fine.left + mortgage.left,
  }
}

/** The same once all are paid, as far as there is money. */
export const payEvening = <T extends Money & Pick<GameState, "paidUp">>(
  state: T,
  day: number,
  config: Config,
): T => {
  const { spent } = state
  const { pays, left } = mortgageOf(state, day, config)
  const wages = spent.wages + wagesOf(state, day, config).pays
  const fines = (spent.fines ?? 0) + fineOf(state, day, config).pays
  const mortgage = spent.mortgage + pays
  // If not, it stays as it was, for the letter to be the same for who closes it second.
  const paidUp = left === 0 ? day : state.paidUp
  return {
    ...state,
    spent: { ...spent, wages, mortgage, ...(fines > 0 && { fines }) },
    paidUp,
  }
}

/**
 * On how many evenings in a row the bank hasn't got all that it is owed, with this one,
 * or 0 if there is enough for it now. One on which nobody closed the bill counts too.
 */
export const eveningsShort = (
  state: Money & Pick<GameState, "paidUp">,
  day: number,
  config: Config,
): number => (mortgageOf(state, day, config).left > 0 ? day - state.paidUp : 0)
