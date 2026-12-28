import { dayPaid } from "./ceremony"
import { minutesIntoDay, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { wageOn, wagesUntil } from "./extras"
import { staffPayOn, staffPayUntil } from "./hiring"
import { inputOf, type Inputs } from "@/src/shared/sim/input"
import type { GameState, Payment } from "./state"

/*
 * What the inn has: all that guests and others have paid, that machines earned, and a little for wood and metal, less what
 * has been spent. Each evening Sally is paid for the day, from her first on, and whoever else
 * is hired. What there isn't enough for is added to the next day's. What a thief has left with
 * is bought anew at once: see thief.ts.
 */

/**
 * What a guest pays who gives so many stars, in whole numbers: more or less than the price.
 */
export const amountFor = (
  fullPrice: number,
  stars: number,
  { paysPercent }: Config,
): number => {
  return Math.round((fullPrice * paysPercent[stars]) / 100)
}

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

/** What machines have earned by a day, once there is more on it. */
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
  junkSpent,
  rewards = [],
  spent,
}: Pick<
  GameState,
  "payments" | "takenBefore" | "earned" | "junkSpent" | "rewards" | "spent"
>): number =>
  takenBefore +
  sumOf(payments) +
  sumOf(rewards) +
  (earned?.inAll ?? 0) +
  (junkSpent?.paid ?? 0) -
  (spent.shop + spent.wages + (spent.stolen ?? 0))

/**
 * The state once so much has been paid at once, or all that there is if that is less. It
 * is counted as what a thief has cost.
 */
export const withCost = <T extends Parameters<typeof moneyOf>[0]>(
  state: T,
  amount: number,
): T => {
  const pays = Math.min(amount, moneyOf(state))
  if (pays <= 0) return state
  const { spent } = state
  return { ...state, spent: { ...spent, stolen: (spent.stolen ?? 0) + pays } }
}

/**
 * The state with what players have just cheated, for trying things out. It is with what was
 * taken on days that are over, so the report on this one doesn't tell of it.
 */
export const withCheats = (
  state: GameState,
  inputs: Inputs,
  { cheatGives }: Config,
): GameState => {
  const cheating = state.players.filter(({ id }) => {
    const { cheats, away } = inputOf(inputs, id)
    return cheats && !away
  })
  if (cheating.length === 0) return state
  const takenBefore = state.takenBefore + cheating.length * cheatGives
  return { ...state, takenBefore }
}

type Takings = Pick<GameState, "step" | "payments" | "takenBefore">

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
    dayPaid(each, config) < todayOf(state, config)
  const isUp =
    minutesIntoDay(timeOf(state, config), config) >= config.bedtime.wakeAt
  if (!isUp || !payments.some(isOld)) return { payments, takenBefore }
  return {
    payments: payments.filter((each) => !isOld(each)),
    takenBefore: takenBefore + sumOf(payments.filter(isOld)),
  }
}

/** What there is to pay the staff on an evening. */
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
  | "payments"
  | "takenBefore"
  | "earned"
  | "rewards"
  | "spent"
  | "extras"
  | "handyman"
  | "cleaners"
  | "chef"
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
  const pays = Math.min(due, Math.max(0, money))
  return { today, before: due - today, due, pays, left: due - pays }
}

/** What the staff is owed on the evening of a day, counted as `dayOf` does. */
export const wagesOf = (state: Money, day: number, config: Config): Bill =>
  billOf(
    wageOn(state, day, config) + staffPayOn(state, day, config),
    wagesUntil(state, day, config) + staffPayUntil(state, day, config),
    ...([state.spent.wages, moneyOf(state)] as const),
  )

/** The same once they are paid, as far as there is money. */
export const payWages = <T extends Money>(
  state: T,
  day: number,
  config: Config,
): T => {
  const { spent } = state
  const wages = spent.wages + wagesOf(state, day, config).pays
  return { ...state, spent: { ...spent, wages } }
}
