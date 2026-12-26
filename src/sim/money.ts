import { dayPaid } from "./ceremony"
import { minutesIntoDay, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { wageOn, wagesUntil } from "./extras"
import { staffPayOn, staffPayUntil } from "./hiring"
import { inputOf, type Inputs } from "@/src/shared/sim/input"
import type { GameState, Payment } from "./state"
import { reliefOf } from "./stories/relief"
import { valuedOn, valuedUntil } from "./valued"

/*
 * What the inn has: all that guests and others have paid, with tips, that machines earned, and a little for eggs and for wood and metal, less what
 * has been spent. The mortgage
 * is due each evening, and before it what Sally is paid for each day from her first on, and the handyman if he is hired, and
 * what the health inspector has fined the inn: see inspector.ts.
 * What a thief has left with is bought anew at once: see thief.ts. What there isn't enough for
 * is added to the next day's. The bank doesn't take the last of the money for only a part of
 * what it is owed: it leaves the inn enough to repair a room, for it to earn the rest.
 */

/**
 * What a guest pays who gives so many stars, in whole numbers: more or less than the price,
 * and a tip on top for a ring that they got back.
 */
export const amountFor = (
  fullPrice: number,
  stars: number,
  { paysPercent, reviewPaysPercent, ring }: Config,
  /** They are a secret reviewer. */
  review = false,
  reasons: Payment["reasons"] = [],
): number => {
  const percent = review ? reviewPaysPercent : paysPercent
  const tip = reasons.includes("ringBack") ? ring.tip : 0
  return Math.round((fullPrice * percent[stars]) / 100) + tip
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

/** What machines and tips have earned by a day, once there is more on it. */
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
  eggMoney = 0,
  junkSpent,
  tips,
  rewards = [],
  spent,
}: Pick<
  GameState,
  | "payments"
  | "takenBefore"
  | "earned"
  | "eggMoney"
  | "junkSpent"
  | "tips"
  | "rewards"
  | "spent"
>): number =>
  takenBefore +
  sumOf(payments) +
  sumOf(rewards) +
  (earned?.inAll ?? 0) +
  eggMoney +
  (junkSpent?.paid ?? 0) +
  tips -
  (spent.mortgage +
    spent.shop +
    spent.wages +
    (spent.fines ?? 0) +
    (spent.stolen ?? 0))

/**
 * The state once so much has been paid at once, or all that there is if that is less. It is no
 * fine, or the next of those would count as paid: what a thief has cost is counted the same.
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
  | (
      | "payments"
      | "takenBefore"
      | "earned"
      | "eggMoney"
      | "tips"
      | "rewards"
      | "spent"
      | "extras"
      | "handyman"
      | "cleaners"
      | "chef"
    )
  | ("valued" | "inspections" | "stories")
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
  /** What is left of it if it isn't enough. */
  leaves = 0,
): Bill => {
  const due = Math.max(0, inAll - paid)
  const today = Math.min(ofDay, due)
  const pays = money >= due ? due : Math.max(0, money - leaves)
  return { today, before: due - today, due, pays, left: due - pays }
}

/** What the staff is owed on the evening of a day, counted as `dayOf` does. */
export const wagesOf = (state: Money, day: number, config: Config): Bill =>
  billOf(
    wageOn(state, day, config) + staffPayOn(state, day, config),
    wagesUntil(state, day, config) + staffPayUntil(state, day, config),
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

/** The mortgage for one day alone, without what the bank's valuer adds to it. */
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

/** The same with what the bank has let the inn off since: see stories/relief.ts. */
export const mortgageDueOn = (
  state: Pick<GameState, "stories">,
  day: number,
  config: Config,
): number => {
  const relief = reliefOf(state)
  const usual = mortgageOn(day, config)
  return relief && day >= relief.from
    ? usual - Math.floor(usual / relief.parts)
    : usual
}

/** And what that has come to until a day, and with it. */
const letOffUntil = (
  state: Pick<GameState, "stories">,
  day: number,
  config: Config,
): number => {
  const relief = reliefOf(state)
  if (!relief) return 0
  let all = 0
  for (let each = relief.from; each <= day; each += 1)
    all += mortgageOn(each, config) - mortgageDueOn(state, each, config)
  return all
}

/** The mortgage on that evening, for which there is what those two leave. */
export const mortgageOf = (state: Money, day: number, config: Config): Bill =>
  billOf(
    mortgageDueOn(state, day, config) + valuedOn(state, day, config),
    mortgageUntil(day, config) -
      letOffUntil(state, day, config) +
      valuedUntil(state, day, config),
    state.spent.mortgage,
    moneyOf(state) -
      wagesOf(state, day, config).pays -
      fineOf(state, day, config).pays,
    config.mortgage.leaves,
  )

/** What the staff is owed, any fine and the mortgage, as one bill. */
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
