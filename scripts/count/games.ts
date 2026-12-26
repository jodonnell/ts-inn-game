import { PLAYERS as SEATS } from "@/src/session/together"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { amountFor, eveningBill, moneyOf, sumOf } from "@/src/sim/money"
import { isTaken } from "@/src/sim/freeRooms"
import { isRunning, type Machine } from "@/src/sim/laundry"
import { strippedIn } from "@/src/sim/linen"
import { SELL_JUNK } from "@/src/sim/shop"
import { paidOn } from "@/src/sim/ceremony"
import { pageOf } from "@/src/sim/report"
import { innWorld as inn } from "@/src/sim/rooms"
import { secondDay } from "@/src/sim/secondDay"
import {
  createGame,
  type GameState,
  type Guest,
  type Meal,
} from "@/src/sim/state"
import { starsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { isRailBare } from "@/src/sim/towels"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { Bot, type Does, type Habits } from "./bot"

/** Who plays, by the id that somebody alone has in the game, so that it opens there. */
export const ME = SEATS[1]

/*
 * Whole games, from the first morning to the evening of a day, by the rules alone: the bot
 * plays, and nothing in the state is set by hand.
 */

/** Who has all in view, and does it at once, but for what everybody forgets now and then. */
export const DECENT: Habits = {
  ...{ notices: 1.5, reacts: 0.25, thinks: 0.6, runs: true },
  ...{ makesUp: true, forgetsDoors: 5, knowsGuests: true },
  chores: ["fire", "web", "board"],
  cooks: true,
}
/** Who comes late, stops to think after each thing, never runs, and leaves what can wait. */
export const SLOPPY: Habits = {
  ...{ notices: 8, reacts: 0.5, thinks: 2.5, runs: false },
  ...{ makesUp: false, forgetsDoors: 50, knowsGuests: false },
  chores: ["web"],
  cooks: true,
}
export const PLAYERS = { decent: DECENT, sloppy: SLOPPY } as const
export type PlayerKind = keyof typeof PLAYERS

/** What to buy, the first first. `repair` is the next room, whichever that is. */
export type Plan = Readonly<{
  buys: readonly string[]
  /** They buy nothing else while they save up for the next thing. */
  saves?: true
}>

export type Evening = Readonly<{
  day: number
  /** What guests paid on it. */
  taken: number
  /** What machines and the bar earned on it. */
  earned: number
  /** The full price of the nights of all who sleep there, paid once they check out. */
  nights: number
  /** What those who stay on would pay for the nights they have slept, with their stars by now. */
  unpaid: number
  /** What there was before the bill. */
  before: number
  /** The bill, with what was left from the days before, and what of it is still owed. */
  bill: number
  owed: number
  /** What there is after the bill, and after the shop. */
  after: number
  kept: number
  bought: readonly string[]
  stars: readonly number[]
  reasons: readonly string[]
  /** The same by guest, for what each reason costs them. */
  stays: readonly Readonly<{ stars: number; reasons: readonly string[] }>[]
  /** The rooms that could be given on that day, and how many a guest had that night. */
  rooms: number
  sleeping: number
  /** How many had enough of waiting on that day, and left without a room. */
  gaveUp: number
  /** For how many seconds a free room lacked sheets or towels while a load was done. */
  stalled: number
  meals: Meals
  /** Steps of the day by what they went on. */
  spent: Readonly<Partial<Record<Does, number>>>
  /** How many pieces of junk are gone in the cellar. */
  dug: number
  bedtime: number
}>

/** How many breakfasts were eaten or never came, by how they were. */
export type Meals = Readonly<Partial<Record<Meal, number>>>

/** In steps. A day that takes longer never ends, as the bot is stuck. */
const LONGEST_DAY = 1.5 * CONFIG.stepsPerDay

export type Day = Readonly<{
  /** As the shop opens in the evening, and as the bill was still to pay. */
  state: GameState
  before: GameState
  bot: Bot
  gaveUp: number
  stalled: number
  meals: Meals
  /** What guests ate that day, by the prices of it. */
  food: number
}>

/** Whether sheets or towels wait in a machine for somebody, and a free room for them. */
const isStalled = (state: GameState, config: Config): boolean => {
  const { laundry, guests } = state
  const isDone = (machine: Machine) =>
    laundry[machine] !== null && !isRunning(state, machine, config)
  if (!isDone("dryer") && !(isDone("washer") && laundry.dryer === null))
    return false
  return roomsToGiveIn(inn, state, config).some((room) => {
    const { bathroom } = inn.guestRooms[room]
    return (
      !isTaken(guests, room) &&
      ((laundry.sheets === 0 && strippedIn(inn, state, room).length > 0) ||
        (laundry.towels === 0 &&
          bathroom !== undefined &&
          isRailBare(inn, state, bathroom)))
    )
  })
}

/** How the breakfast was that a guest has just had, or given up on. */
const mealOf = (before: Guest, { ate, says }: Guest): Meal => {
  if ((ate?.costs ?? 0) === (before.ate?.costs ?? 0)) return "none"
  if (says?.line === "breakfastIsBurnt") return "burnt"
  if (says?.line === "breakfastIsLate") return "late"
  return says?.line === "breakfastIsCold" ? "cold" : "good"
}

/** Plays on until the shop opens in the evening. */
export const playDay = (
  begun: GameState,
  bot: Bot,
  seed: number,
  config: Config,
): Day => {
  let [state, before] = [begun, begun]
  let [gaveUp, stalled, food] = [0, 0, 0]
  const meals: Partial<Record<Meal, number>> = {}
  while (pageOf(state.players[0]) !== "shop") {
    if (pageOf(state.players[0]) === "mortgage") before = state
    const was = state.guests
    const input = bot.play(state, seed, () => null)
    state = tick(inn, state, { [ME]: input }, config)
    gaveUp += state.guests.filter(
      ({ id, says }) =>
        says?.line === "givesUp" &&
        was.some((each) => each.id === id && each.says?.line !== "givesUp"),
    ).length
    for (const guest of state.guests) {
      const last = was.find(({ id }) => id === guest.id)
      if (!last?.breakfast || guest.breakfast) continue
      const meal = mealOf(last, guest)
      meals[meal] = (meals[meal] ?? 0) + 1
      food += (guest.ate?.costs ?? 0) - (last.ate?.costs ?? 0)
    }
    if (state.step % config.stepsPerSecond === 0 && isStalled(state, config))
      stalled += 1
    if (state.step > begun.step + LONGEST_DAY)
      throw new Error(
        `The day never ends, with seed ${seed}: ${bot.describe(state)}`,
      )
  }
  return { state, before, bot, gaveUp, stalled, meals, food }
}

type Buys = Parameters<Bot["play"]>[2]
/** Shops until the player says goodnight. */
const shutShop = (
  { state: open, bot }: Day,
  seed: number,
  buys: Buys,
  config: Config,
): GameState => {
  let state = open
  while (pageOf(state.players[0]) === "shop")
    state = tick(
      ...([inn, state, { [ME]: bot.play(state, seed, buys) }] as const),
      config,
    )
  return state
}

/** The morning after a day on which nothing is bought, as the player gets up. */
export const morningAfter = (
  day: Day,
  seed: number,
  config: Config = CONFIG,
): GameState => {
  let state = shutShop(day, seed, () => null, config)
  while (state.players[0].inBed !== undefined)
    state = tick(inn, state, { [ME]: NO_INPUT }, config)
  return state
}

export type Watch = (failed: Readonly<Record<string, number>>) => void

/** The first day, which is the same whatever is bought later. */
export const beginGame = (
  seed: number,
  habits: Habits,
  config: Config = CONFIG,
): Day =>
  playDay(
    createGame(inn, { seed, players: [ME] }),
    ...([new Bot(habits, seed, config), seed, config] as const),
  )

const earnedOn = ({ earned }: GameState, day: number) =>
  earned?.day === day ? earned.onDay : 0

/**
 * The first day as `beginGame` has it, but put together at once and not played, for games
 * that are about the days after it.
 */
export const beginSecondDay = (
  seed: number,
  habits: Habits,
  config: Config = CONFIG,
): Day =>
  playDay(
    secondDay(inn, { seed, players: [ME] }, config),
    ...([new Bot(habits, seed, config), seed, config] as const),
  )

/** What there is to say of a day, once the shop is shut again. */
const eveningOf = (
  day: number,
  { state, before, bot, gaveUp, stalled, meals }: Day,
  { kept, bought }: Readonly<{ kept: GameState; bought: readonly string[] }>,
  config: Config,
): Evening => {
  const paid = paidOn(state, day, config)
  const sleeping = state.guests.flatMap((guest) =>
    guest.room === null || guest.plan === "leave"
      ? []
      : [{ guest, price: config.roomPrices[guest.room] }],
  )
  const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0)
  return {
    ...{
      day,
      taken: sumOf(paid),
      earned: earnedOn(state, day),
      before: moneyOf(before),
    },
    nights: sum(sleeping.map(({ price }) => price)),
    unpaid: sum(
      sleeping.map(({ guest, price }) =>
        amountFor(
          Math.max(0, day - guest.cameOn) * price,
          ...([starsOf(guest, config), config] as const),
        ),
      ),
    ),
    bill: eveningBill(before, day, config).due,
    owed: eveningBill(state, day, config).due,
    ...{ after: moneyOf(state), kept: moneyOf(kept), bought },
    stars: paid.map(({ stars }) => stars),
    reasons: paid.flatMap(({ reasons }) => reasons),
    stays: paid.map(({ stars, reasons }) => ({ stars, reasons })),
    rooms: roomsToGiveIn(inn, state, config).length,
    sleeping: sleeping.length,
    ...{ gaveUp, stalled, meals, spent: bot.spent },
    dug: Object.values(state.junk).filter((each) => each === "gone").length,
    bedtime: minutesIntoDay(timeOf(state, config), config),
  }
}

/** From the shop on the first evening to that of the last day, by a plan of what to buy. */
export const playOn = (
  begun: Day,
  habits: Habits,
  {
    plan,
    seed,
    lastDay,
  }: Readonly<{ plan: Plan; seed: number; lastDay: number }>,
  config: Config = CONFIG,
  watch: Watch = () => {},
): readonly Evening[] => {
  const evenings: Evening[] = []
  let today = begun
  let left = [...plan.buys]
  for (let day = 0; ; day += 1) {
    const bought: string[] = []
    const buys: Buys = (_, choices) => {
      // It takes nothing that they could still need.
      if (choices.includes(SELL_JUNK) && habits.digs) return SELL_JUNK
      for (const [i, want] of left.entries()) {
        const found = choices.find(
          (each) => each === want || each.startsWith(`${want}:`),
        )
        if (found) {
          left = left.toSpliced(i, 1)
          bought.push(found)
          return found
        }
        if (plan.saves && !["fullDays", "coffeeBreaks"].includes(want))
          return null
      }
      return null
    }
    const state = shutShop(today, seed, buys, config)
    evenings.push(eveningOf(day, today, { kept: state, bought }, config))
    watch(today.bot.failed)
    if (day === lastDay) return evenings
    const bot = new Bot(habits, seed * 31 + day + 1, config)
    today = playDay(state, bot, seed, config)
  }
}
