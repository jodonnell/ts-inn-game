import { valuedUntil } from "@/src/sim/valued"
import { PLAYERS as SEATS } from "@/src/session/together"
import { minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG, type Config, type ItemId } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import {
  amountFor,
  eveningBill,
  fineOf,
  mortgageOn,
  moneyOf,
  sumOf,
  wagesOf,
} from "@/src/sim/money"
import { isTaken } from "@/src/sim/freeRooms"
import { isRunning, type Machine } from "@/src/sim/laundry"
import { strippedIn } from "@/src/sim/linen"
import { itemsIn, SELL_JUNK } from "@/src/sim/shop"
import { paidOn } from "@/src/sim/ceremony"
import { pageOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { secondDay } from "@/src/sim/secondDay"
import {
  createGame,
  type GameState,
  type Guest,
  type Meal,
  type Player,
} from "@/src/sim/state"
import { starsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { isRailBare } from "@/src/sim/towels"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { worldOf } from "@/src/sim/wings"
import type { World } from "@/src/sim/world"
import { Bot, type Does, type Habits } from "./bot"
import { Tallier, type Tally } from "./tally"
import { Team } from "./team"

/** Who plays, by the ids that they have in the game, so that it opens there. */
export const seatsFor = (players: 1 | 2) =>
  players === 1 ? [SEATS[1]] : [SEATS[1], SEATS[2]]
/** Who plays alone. */
export const ME = SEATS[1]

/*
 * Whole games, from the first morning to the evening of a day, by the rules alone: the bots
 * play, and nothing in the state is set by hand.
 */

/** Who has all in view and does it at once, quicker than people do: earlier counts are by them. */
export const DECENT: Habits = {
  ...{ notices: 1.5, reacts: 0.25, thinks: 0.6, runs: true, bothers: 100 },
  ...{ makesUp: true, forgetsDoors: 5, knowsGuests: true },
  ...{ chores: ["fire", "web", "board"], listens: 100, helps: true },
  cooks: true,
}
/** Who has the inn in view, does what is next soon after, and leaves little lying. */
export const CAREFUL: Habits = {
  ...{ notices: 4, reacts: 0.4, thinks: 2.5, runs: true, bothers: 40 },
  ...{ makesUp: true, forgetsDoors: 20, knowsGuests: true },
  ...{ chores: ["fire", "web", "board"], listens: 90, helps: true },
  cooks: true,
}
/** Who knows the inn, but looks round before the next thing, and doesn't see all at once. */
export const USUAL: Habits = {
  ...{ notices: 8, reacts: 0.5, thinks: 4.5, runs: true, bothers: 20 },
  ...{ makesUp: true, forgetsDoors: 35, knowsGuests: true },
  ...{ chores: ["fire", "web", "board"], listens: 70, helps: true },
  cooks: true,
}
/** Who comes late, stops to think after each thing, never runs, and leaves what can wait. */
export const SLOPPY: Habits = {
  ...{ notices: 14, reacts: 0.6, thinks: 7, runs: false, bothers: 10 },
  ...{ makesUp: false, forgetsDoors: 60, knowsGuests: false },
  ...{ chores: ["web"], listens: 40, helps: false },
  cooks: true,
}
export const PLAYERS = {
  decent: DECENT,
  ...{ careful: CAREFUL, usual: USUAL, sloppy: SLOPPY },
} as const
export type PlayerKind = keyof typeof PLAYERS

/** One of them alone, or two who are alike and share the work. */
export type Crew = Readonly<{ habits: Habits; players: 1 | 2 }>

/** The bots of a crew for a day. They keep nothing from the day before. */
export const botsFor = (
  { habits, players }: Crew,
  seed: number,
  config: Config,
) => {
  const team = new Team()
  return seatsFor(players).map(
    (id, i) => new Bot(habits, seed + i * 104729, config, id, team),
  )
}

/** What to buy, the first first. `repair` is the next room, whichever that is. */
export type Plan = Readonly<{
  buys: readonly string[]
  /** They buy nothing else while they save up for the next thing. */
  saves?: true
  /** Or only while it is one of these that comes next. */
  savesFor?: readonly string[]
  /** And they buy none of those, nor what comes after it, for as long as they owe anything. */
  paysFirst?: true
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
  /** What of the bill is new on this day, and what of that is for the staff and for fines. */
  newBill: number
  wages: number
  fines: number
  /** What there is after the bill, and after the shop. */
  after: number
  kept: number
  bought: readonly string[]
  /** For each who paid: their stars, and what they minded or liked. */
  stays: readonly Readonly<{ stars: number; reasons: readonly string[] }>[]
  /** The rooms that could be given on that day, and how many a guest had that night. */
  rooms: number
  sleeping: number
  /** For how many seconds a free room lacked sheets or towels while a load was done. */
  stalled: number
  meals: Meals
  /** Steps of the day by what they went on, for each player. */
  spent: readonly Readonly<Partial<Record<Does, number>>>[]
  /** How many pieces of junk are gone in the cellar. */
  dug: number
  bedtime: number
  tally: Tally
}>

/** Whether it is something that a player has for themselves, such as shoes. */
const isItem = (ware: string): ware is ItemId =>
  itemsIn(CONFIG).some((item) => item === ware)

/** How many breakfasts were eaten or never came, by how they were. */
export type Meals = Readonly<Partial<Record<Meal, number>>>

/** In steps. A day that takes longer never ends, as the bot is stuck. */
const LONGEST_DAY = 1.5 * CONFIG.stepsPerDay

export type Day = Readonly<{
  /** As the shop opens in the evening, and as the bill was still to pay. */
  state: GameState
  before: GameState
  bots: readonly Bot[]
  stalled: number
  tally: Tally
  meals: Meals
  /** What guests ate that day, by the prices of it. */
  food: number
}>

/** Whether sheets or towels wait in a machine for somebody, and a free room for them. */
const isStalled = (inn: World, state: GameState, config: Config): boolean => {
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

/** What each of them does in a step, but for those who are to wait. */
const inputsOf = (
  state: GameState,
  bots: readonly Bot[],
  seed: number,
  buys: Buys,
  isToWait: (player: Player) => boolean,
) =>
  Object.fromEntries(
    state.players.map((player) => [
      player.id,
      isToWait(player)
        ? NO_INPUT
        : bots
            .find(({ id }) => id === player.id)!
            .play(state, seed, (at, choices) => buys(at, choices, player.id)),
    ]),
  )
const isInShop = (player: Player) => pageOf(player) === "shop"

/** How the breakfast was that a guest has just had, or given up on. */
const mealOf = (before: Guest, { ate, says }: Guest): Meal => {
  if ((ate?.costs ?? 0) === (before.ate?.costs ?? 0)) return "none"
  if (says?.line === "breakfastIsBurnt") return "burnt"
  if (says?.line === "breakfastIsLate") return "late"
  return says?.line === "breakfastIsCold" ? "cold" : "good"
}

/**
 * In minutes. Who is in the shop sooner after the last evening was got out of bed by something
 * that night, and is on their way back into it: that is no new evening.
 */
const LONGEST_NIGHT = 10 * 60

/** Plays on until the shop opens in the evening, for all of them. */
export const playDay = (
  begun: GameState,
  bots: readonly Bot[],
  seed: number,
  config: Config,
  /** None if it begins on an evening that is itself the one that is asked for. */
  night = LONGEST_NIGHT,
): Day => {
  let [state, before] = [begun, begun]
  let [stalled, food] = [0, 0]
  const meals: Partial<Record<Meal, number>> = {}
  const tallier = new Tallier(config)
  const dayFrom = timeOf(begun, config) + night
  const isNight = () => timeOf(state, config) < dayFrom
  while (isNight() || !state.players.every(isInShop)) {
    const isToWait = (player: Player) => isInShop(player) && !isNight()
    const isPaid = state.players.some(isInShop)
    if (!isPaid && state.players.some((each) => pageOf(each) === "mortgage"))
      before = state
    const inputs = inputsOf(state, bots, seed, () => null, isToWait)
    const next = tick(innWorld, state, inputs, config)
    const inn = worldOf(innWorld, next)
    tallier.see(inn, state, next)
    for (const guest of next.guests) {
      const last = state.guests.find(({ id }) => id === guest.id)
      if (!last?.breakfast || guest.breakfast) continue
      const meal = mealOf(last, guest)
      meals[meal] = (meals[meal] ?? 0) + 1
      food += (guest.ate?.costs ?? 0) - (last.ate?.costs ?? 0)
    }
    state = next
    if (
      state.step % config.stepsPerSecond === 0 &&
      isStalled(inn, state, config)
    )
      stalled += 1
    if (state.step > begun.step + LONGEST_DAY)
      throw new Error(
        `The day never ends, with seed ${seed}: ${bots.map((each) => each.describe(state)).join()}`,
      )
  }
  const inn = worldOf(innWorld, state)
  const tally = tallier.sumUp(inn, state, todayOf(before, config))
  return { state, before, bots, stalled, meals, food, tally }
}

type Buys = (
  state: GameState,
  choices: readonly string[],
  player: string,
) => string | null
/** Shops until all of them say goodnight. */
const shutShop = (
  { state: open, bots }: Day,
  seed: number,
  buys: Buys,
  config: Config,
): GameState => {
  let state = open
  while (state.players.some(isInShop)) {
    const isOut = (player: Player) => !isInShop(player)
    const inputs = inputsOf(state, bots, seed, buys, isOut)
    state = tick(innWorld, state, inputs, config)
  }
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
    state = tick(innWorld, state, {}, config)
  return state
}

export type Watch = (failed: Readonly<Record<string, number>>) => void

/** The first day, which is the same whatever is bought later. */
export const beginGame = (
  seed: number,
  crew: Crew,
  config: Config = CONFIG,
): Day =>
  playDay(
    createGame(innWorld, { seed, players: seatsFor(crew.players) }),
    ...([botsFor(crew, seed, config), seed, config] as const),
  )

const earnedOn = ({ earned }: GameState, day: number) =>
  earned?.day === day ? earned.onDay : 0

/**
 * The first day as `beginGame` has it, but put together at once and not played, for games
 * that are about the days after it.
 */
export const beginSecondDay = (
  seed: number,
  crew: Crew,
  config: Config = CONFIG,
): Day =>
  playDay(
    secondDay(innWorld, { seed, players: seatsFor(crew.players) }, config),
    ...([botsFor(crew, seed, config), seed, config, 0] as const),
  )

/** A later day of the same game. */
export const playNext = (
  state: GameState,
  crew: Crew,
  seed: number,
  day: number,
  config: Config = CONFIG,
): Day => playDay(state, botsFor(crew, seed * 31 + day, config), seed, config)

/** What there is to say of a day, once the shop is shut again. */
const eveningOf = (
  day: number,
  { state, before, bots, stalled, meals, tally }: Day,
  { kept, bought }: Readonly<{ kept: GameState; bought: readonly string[] }>,
  config: Config,
): Evening => {
  const inn = worldOf(innWorld, state)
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
    newBill: 0,
    wages: wagesOf(before, day, config).today,
    fines: fineOf(before, day, config).today,
    owed: eveningBill(kept, day, config).due,
    ...{ after: moneyOf(state), kept: moneyOf(kept), bought },
    stays: paid.map(({ stars, reasons }) => ({ stars, reasons })),
    rooms: roomsToGiveIn(inn, state, config).length,
    sleeping: sleeping.length,
    ...{ stalled, meals, tally, spent: bots.map(({ spent }) => spent) },
    dug: Object.values(state.junk).filter((each) => each === "gone").length,
    bedtime: minutesIntoDay(timeOf(state, config), config),
  }
}

/**
 * What the bank wants otherwise than by the rules of the game, which has none of this: never
 * more than so much a day, and so much more a day for each wing and the kitchen, in place of
 * what those cost at once, or for each room that can be let.
 */
export type Bank = Readonly<{
  /** Of what the mortgage of each day is, so much in percent. */
  share?: number
  cap?: number
  credit?: number
  perRoom?: number
}>

/** How much less of the mortgage of a day that is, or more if it is below 0. */
const letOffOn = (
  state: GameState,
  day: number,
  { share = 100, cap = Infinity, credit = 0, perRoom = 0 }: Bank,
  config: Config,
) => {
  const wings = Object.values(state.wings ?? {}).map(({ opensOn }) => opensOn)
  const steps = [...wings, ...(state.kitchen ? [state.kitchen.opensOn] : [])]
  const open = steps.filter((opensOn) => opensOn <= day)
  const rooms = roomsToGiveIn(worldOf(innWorld, state), state, config).length
  const asked = mortgageOn(day, config)
  const wanted =
    Math.min(Math.round((asked * share) / 100), cap) +
    credit * open.length +
    perRoom * rooms
  return asked - wanted
}

/**
 * The game never takes what the bank's valuer adds to the bill, as payEvening in settle.ts
 * isn't told of `valued`, so it stays owed for good. Here it is paid if there is money for it.
 */
const withValuerPaid = (
  state: GameState,
  day: number,
  config: Config,
): GameState => {
  const { due } = eveningBill(state, day, config)
  if (due === 0 || due > valuedUntil(state, day, config)) return state
  if (moneyOf(state) < due) return state
  const { spent } = state
  return { ...state, spent: { ...spent, mortgage: spent.mortgage + due } }
}

/** From the shop on the first evening to that of the last day, by a plan of what to buy. */
export const playOn = (
  begun: Day,
  crew: Crew,
  {
    plan,
    seed,
    lastDay,
    bank = {},
  }: Readonly<{ plan: Plan; seed: number; lastDay: number; bank?: Bank }>,
  config: Config = CONFIG,
  watch: Watch = () => {},
): readonly Evening[] => {
  const evenings: Evening[] = []
  let today = begun
  let left = [...plan.buys]
  for (let day = 0; ; day += 1) {
    const bought: string[] = []
    const buys: Buys = (state, choices, player) => {
      // It takes nothing that they could still need.
      if (choices.includes(SELL_JUNK) && crew.habits.digs) return SELL_JUNK
      // Whatever the bank has left them goes into a room first.
      const isInDebt = eveningBill(state, day, config).due > 0
      const isRepair = (want: string) => want === "repair"
      const wants = [...left.entries()].toSorted(
        ([, one], [, other]) =>
          Number(isInDebt && isRepair(other)) -
          Number(isInDebt && isRepair(one)),
      )
      for (const [i, want] of wants) {
        const isBig = plan.savesFor?.includes(want) === true
        if (isBig && plan.paysFirst && isInDebt) return null
        const found = choices.find(
          (each) => each === want || each.startsWith(`${want}:`),
        )
        if (found) {
          const isOwn = isItem(found)
          // What is for the inn is bought by one of them, not by both at once.
          if (!isOwn && player !== state.players[0].id) continue
          const others = state.players.filter(({ id }) => id !== player)
          const isForOther =
            isOwn && others.some((other) => !(other.owns ?? []).includes(found))
          if (!isForOther) left = left.toSpliced(i, 1)
          bought.push(found)
          return found
        }
        if (plan.savesFor?.includes(want)) return null
        if (plan.saves && !["fullDays", "coffeeBreaks"].includes(want))
          return null
      }
      return null
    }
    const state = withValuerPaid(
      shutShop(today, seed, buys, config),
      day,
      config,
    )
    const evening = eveningOf(day, today, { kept: state, bought }, config)
    // By what was left, as that holds for a capped mortgage as well.
    const newBill = evening.bill - (evenings.at(-1)?.owed ?? 0)
    evenings.push({ ...evening, newBill })
    for (const { failed } of today.bots) watch(failed)
    if (day === lastDay) return evenings
    const letOff = letOffOn(state, day + 1, bank, config)
    const morning = {
      ...{ ...state, takenBefore: state.takenBefore + letOff },
      spent: { ...state.spent, mortgage: state.spent.mortgage + letOff },
    }
    today = playNext(morning, crew, seed, day + 1, config)
  }
}
