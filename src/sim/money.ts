import { dayPaid } from "./ceremony"
import { minutesIntoDay, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { wageOn, wagesUntil } from "./extras"
import { hirePayOn, hirePayUntil } from "./hiring"
import type { GameState, Payment } from "./state"

/*
 * What the inn has: all that guests have paid, with tips, and machines earned, less what
 * has been spent. The mortgage
 * is due each evening, and before it what Sally is paid for each day from her first on, and the handyman if he is hired.
 * What a thief has left with is bought anew at once: see thief.ts. What there isn't enough for
 * is added to the next day's.
 */

/**
 * What a guest pays who gives so many stars, in whole numbers: more or less than the price,
 * and a tip on top for a ring that they got back.
 */
export const amountFor = (
  fullPrice: number,
  stars: number,
  { paysPercent, ring }: Config,
  reasons: Payment["reasons"] = [],
): number =>
  Math.round((fullPrice * paysPercent[stars]) / 100) +
  (reasons.includes("ringBack") ? ring.tip : 0)

/** What a guest leaves in the tip jar who gives so many stars, if the inn has one. */
export const tipFor = (
  { innOwns }: Pick<GameState, "innOwns">,
  given: number,
  { innShop, stars }: Config,
): number =>
  innOwns.includes("tipJar") && given === stars.most ? innShop.tipJar.tip : 0

/** The money in some payments. */
export const sumOf = (payments: readonly Pick<Payment, "amount">[]): number =>
  payments.reduce((sum, { amount }) => sum + amount, 0)

/** What machines have earned by a day, once they take in more on it. */
export const withEarned = (
  { earned }: Pick<GameState, "earned">,
  amount: number,
  day: number,
): NonNullable<GameState["earned"]> => ({
  inAll: (earned?.inAll ?? 0) + amount,
  day,
  onDay: (earned?.day === day ? earned.onDay : 0) + amount,
})

/** What there is to spend. */
export const moneyOf = ({
  payments,
  takenBefore,
  earned,
  tips = [],
  spent,
}: Pick<
  GameState,
  "payments" | "takenBefore" | "earned" | "tips" | "spent"
>): number =>
  takenBefore +
  sumOf(payments) +
  sumOf(tips) +
  (earned?.inAll ?? 0) -
  (spent.mortgage + spent.shop + spent.wages + (spent.stolen ?? 0))

type Takings = Pick<GameState, "step" | "playFrom" | "payments" | "takenBefore">

/**
 * The payments of days that are over as one sum, which keeps saves short. Those of
 * yesterday are kept until all are up, for the report on it: see `wakeUp` in bedtime.ts.
 */
export const sumUpTakings = (
  state: Takings,
  config: Config,
): Pick<GameState, "payments" | "takenBefore"> => {
  const { payments, takenBefore } = state
  const isOld = (each: Payment) =>
    dayPaid(state, each, config) < todayOf(state, config)
  const isUp =
    minutesIntoDay(timeOf(state, config), config) >= config.bedtime.wakeAt
  if (!isUp || !payments.some(isOld)) return { payments, takenBefore }
  return {
    payments: payments.filter((each) => !isOld(each)),
    takenBefore: takenBefore + sumOf(payments.filter(isOld)),
  }
}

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

type Money = Pick<
  GameState,
  | ("payments" | "takenBefore" | "earned" | "tips")
  | ("spent" | "extras" | "handyman")
>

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

/** What the staff is owed on the evening of a day, counted as `dayOf` does. */
export const wagesOf = (state: Money, day: number, config: Config): Bill =>
  billOf(
    wageOn(state, day, config) + hirePayOn(state, day, config),
    wagesUntil(state, day, config) + hirePayUntil(state, day, config),
    ...([state.spent.wages, moneyOf(state)] as const),
  )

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

/** The mortgage on that evening, for which there is what she leaves. */
export const mortgageOf = (state: Money, day: number, config: Config): Bill =>
  billOf(
    mortgageOn(day, config),
    mortgageUntil(day, config),
    state.spent.mortgage,
    moneyOf(state) - wagesOf(state, day, config).pays,
  )

/** What the staff is owed and the mortgage, as one bill. */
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
export const payEvening = <T extends Money & Pick<GameState, "paidUp">>(
  state: T,
  day: number,
  config: Config,
): T => {
  const { spent } = state
  const { pays, left } = mortgageOf(state, day, config)
  const wages = spent.wages + wagesOf(state, day, config).pays
  const mortgage = spent.mortgage + pays
  // If not, it stays as it was, for the letter to be the same for who closes it second.
  const paidUp = left === 0 ? day : state.paidUp
  return { ...state, spent: { ...spent, wages, mortgage }, paidUp }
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
