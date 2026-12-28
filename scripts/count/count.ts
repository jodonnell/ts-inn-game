import { writeFileSync } from "node:fs"
import { CONFIG } from "@/src/sim/config"
import { extrasIn } from "@/src/sim/extras"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { PROJECT_IDS } from "@/src/sim/projects"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
import type { Does } from "./bot"
import { printChef } from "./chef"
import {
  beginGame,
  playOn,
  PLAYERS,
  type Crew,
  type Evening,
  type Meals,
  type Plan,
  type PlayerKind,
} from "./games"
import { printDays } from "./days"
import { playEvent, printEvents, type EventSpec } from "./events"
import { menuOf, playKitchen, type KitchenDay } from "./kitchen"
import { printSaturday } from "./saturday"
import { playTown, printTown } from "./townDays"
import { KINDS, playFourDays, type KindId } from "./fourDays"
import { printFourDays } from "./printFourDays"

/*
 * What can be asked of the count, with the seeds of the games as "1-8":
 *
 *   evenings [plans] [seeds]   the money of each evening for each plan of what to buy, with
 *                              what the days were like
 *   worth [things] [seeds]     what each thing saves or earns a day, had for nothing from
 *                              the first evening it can be on
 *   events [names] [seeds]     what each event of later days costs, on a day with nothing
 *                              else against the same day without it
 *   kitchen [menus] [seeds]    what a kitchen comes to a day, for menus such as juice+pancakes,
 *                              or none, with --rooms=5,10. More than 5 need --wings=1 or 2
 *   chef [orders] [seeds]      what the chef brings in on a day, by how many breakfasts are
 *                              ordered, as "2-6", with --menu=juice+trays: see chef.ts
 *   town [days] [seeds]        how much of a day at the inn is left over in a game with a town
 *   first [days] [seeds]       the first days of a game with a town, from the opening on, by
 *                              bots that do all of it, --player=careful or clumsy,
 *                              --players=1 or 2, and all of those without: see docs/last-inn-numbers.md.
 *                              They build the kitchen first, or --builds=east-wing
 *   saturday [seed]            a save code from Saturday morning, for the menu: see saturday.ts
 *
 * Plans are divided by commas: one of PLANS below, or things by their ids, joined by "+"
 * and bought in that order.
 *
 *   --player=careful    only one of the three: careful, usual or sloppy
 *   --players=2         two who are alike and share the work, rather than one alone
 *   --until=9           the last day, counted from Friday, which is 0: 5 is Wednesday, as
 *                       without this, and 9 the second Sunday
 *   --with=repair       what they have in any case, for `worth`
 *   --tends-bar          they tend the bar in the evening, once they have one
 *   --set=a.b=1         another number in CONFIG, such as innShop.doormat.price=20
 *   --wings=2           with so many wings open, of 5 rooms each: for `chef` and `kitchen`
 *   --json=file         all that was counted, besides
 *   --at-once=4         so many games side by side, each in a process of its own: only on a
 *                       computer that nobody else works on
 */

/** All that is paid once, but rooms: what costs little first. */
const THINGS = [
  ...(["goodBroom", "longCord", "spareLinen", "properPlunger"] as const),
  ...(["fuseLabels", "doormat", "bigCoffeeMachine", "betterMop"] as const),
  ...(["basket", "runningShoes"] as const),
]
const USUAL = [
  ...(["goodBroom", "betterMop", "repair", "runningShoes"] as const),
  ...(["spareLinen", "properPlunger", "repair", "basket"] as const),
  ...(["doormat", "bigCoffeeMachine", "repair", "repair"] as const),
]
/** What helps and costs little, and each room of the inn that there was. */
const BEGIN = [
  ...(["goodBroom", "betterMop", "repair", "spareLinen"] as const),
  ...(["properPlunger", "repair"] as const),
]
const SMALL = [
  ...(["goodBroom", "betterMop", "spareLinen", "properPlunger"] as const),
  ...(["runningShoes", "basket", "doormat", "bigCoffeeMachine"] as const),
]
const FIXED = ["repair", "repair"]
const MENU = Array<string>(5).fill("menu")
const HANDS = ["ramona", "mortimer", "fullDays", "lyle"]
const REST = ["runningShoes", "basket", "doormat", "bigCoffeeMachine", "repair"]
const GROW = [
  ...[...BEGIN, "wing", "ramona", "repair", "runningShoes", "repair"],
  ...["wing", "mortimer", "repair", "repair", ...REST],
  ...["kitchen", "auguste", "menu", "menu", "menu", "bar"],
]
/** The same with the bar before the kitchen. */
const BAR_FIRST = GROW.filter((each) => each !== "bar").toSpliced(
  GROW.indexOf("kitchen"),
  0,
  "bar",
)
const BIG = ["wing", "kitchen", "bar"]
const PLANS: Readonly<Record<string, Plan>> = {
  nothing: { buys: [] },
  room: { buys: ["repair"] },
  rooms: { buys: ["repair", "repair"] },
  // Whatever of it there is money for, on each evening
  things: { buys: THINGS },
  // A room before anything else, then what helps with it
  helped: {
    buys: ["repair", "goodBroom", "betterMop", "spareLinen"],
    saves: true,
  },
  // A room, and Sally for longer
  sally: { buys: ["repair", "fullDays"], saves: true },
  // As people do: what helps and costs little, a room as soon as there is money for it
  usual: { buys: USUAL },
  // The same, and then the wing, and the floor above that
  wing: { buys: ["wing", ...USUAL, "wing"] },
  // And with who cleans there
  staffed: { buys: ["wing", "ramona", ...USUAL, "wing", "mortimer"] },
  // Each step of growth with all before it, to be counted with all of it for nothing
  g0: { buys: SMALL },
  g1: { buys: [...SMALL, "repair"] },
  g2: { buys: [...SMALL, ...FIXED] },
  g2sally: { buys: [...SMALL, ...FIXED, "fullDays"] },
  b2: { buys: [...SMALL, ...FIXED, ...Array<string>(5).fill("bed")] },
  g3: { buys: [...SMALL, ...FIXED, "wing"] },
  g4: { buys: [...SMALL, ...FIXED, "wing", "ramona"] },
  g5: { buys: [...SMALL, ...FIXED, "wing", "wing", "ramona"] },
  g6: { buys: [...SMALL, ...FIXED, "wing", "wing", "ramona", "mortimer"] },
  g7: { buys: [...SMALL, ...FIXED, "wing", "wing", ...HANDS] },
  p2: { buys: [...SMALL, ...FIXED, "bar"] },
  p6: { buys: [...SMALL, ...FIXED, "bar", "wing", "ramona"] },
  k2: { buys: [...SMALL, ...FIXED, "kitchen"] },
  c2: { buys: [...SMALL, ...FIXED, "kitchen", "auguste"] },
  m2: { buys: [...SMALL, ...FIXED, "kitchen", "auguste", ...MENU] },
  m4: {
    buys: [...SMALL, ...FIXED, "wing", "ramona", "kitchen", "auguste", ...MENU],
  },
  p4: { buys: [...SMALL, ...FIXED, "wing", "ramona", "bar"] },
  c4: { buys: [...SMALL, ...FIXED, "wing", "kitchen", "ramona", "auguste"] },
  // Whoever grows: each step is saved for, with who helps with it as soon as it is there
  grow: { buys: GROW, savesFor: BIG },
  barFirst: { buys: BAR_FIRST, savesFor: BIG },
  // And who owes nothing as they do
  prudent: { buys: GROW, savesFor: BIG, paysFirst: true },
  cook: {
    buys: [...BEGIN, "kitchen", ...REST, "wing", "ramona", "wing", "mortimer"],
    savesFor: ["wing", "kitchen"],
  },
  // The kitchen first, for breakfasts
  kitchen: { buys: ["kitchen", ...USUAL] },
  // The same as ever, with who can be paid to help
  sallyToo: { buys: ["fullDays", ...USUAL] },
}
const planOf = (name: string): Plan =>
  PLANS[name] ?? { buys: name.split("+"), saves: true }

type Numbers = Record<string, unknown>
/**
 * Puts another number in CONFIG itself, and says what it was. Rules that keep what they
 * have worked out do so for one config only: with a copy the games take ten times as long.
 */
const setNumber = (path: string, value: number): number => {
  const keys = path.split(".")
  const last = keys.pop()!
  const holder = keys.reduce<Numbers>(
    (at, key) => at[key] as Numbers,
    CONFIG as unknown as Numbers,
  )
  const before = holder?.[last]
  if (typeof before !== "number")
    throw new Error(`There is no number ${path} in CONFIG`)
  holder[last] = value
  return before
}
/** All that is paid once. */
const pricesInAll = (): string[] => [
  ...Object.keys(CONFIG.shop).map((id) => `shop.${id}.price`),
  ...Object.keys(CONFIG.innShop).map((id) => `innShop.${id}.price`),
  "repair.price",
]

/** A game to play, for any process that has nothing else to do. */
export type Spec = Readonly<{
  player: PlayerKind
  players: 1 | 2
  plan: string
  seed: number
  lastDay: number
  tendsBar?: true
  /** Other numbers in CONFIG, by their paths. */
  sets: Readonly<Record<string, number>>
  /** All that is paid once is to be had for nothing. */
  isFree?: true
}>

/** The first day that was played last, as it is the same for each plan. */
let first: Readonly<{ key: string; day: ReturnType<typeof beginGame> }> | null =
  null

export const playGame = (spec: Spec): Game => {
  const { player, players, plan, seed, lastDay, tendsBar, sets, isFree } = spec
  const all = {
    ...(isFree && Object.fromEntries(pricesInAll().map((path) => [path, 0]))),
    ...sets,
  }
  const before = Object.entries(all).map(
    ([path, value]) => [path, setNumber(path, value)] as const,
  )
  const crew: Crew = {
    habits: {
      ...PLAYERS[player],
      ...(tendsBar && { tendsBar }),
    },
    players,
  }
  const failed: Record<string, number> = {}
  const key = JSON.stringify([player, players, seed, tendsBar, all])
  if (first?.key !== key) first = { key, day: beginGame(seed, crew) }
  const evenings = playOn(
    ...([first.day, crew] as const),
    { plan: planOf(plan), seed, lastDay },
    ...([
      CONFIG,
      (of: Readonly<Record<string, number>>) => {
        for (const [does, times] of Object.entries(of))
          failed[does] = (failed[does] ?? 0) + times
      },
    ] as const),
  )
  for (const [path, value] of before.toReversed()) setNumber(path, value)
  return { player, players, plan, seed, evenings, failed }
}

const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0)
const mean = (all: readonly number[]) =>
  all.reduce((sum, each) => sum + each, 0) / Math.max(1, all.length)
/** How far one game is from another, as a standard deviation. */
const spread = (all: readonly number[]) =>
  Math.sqrt(
    all.reduce((sum, each) => sum + (each - mean(all)) ** 2, 0) /
      Math.max(1, all.length - 1),
  )

const CHORES: readonly Does[] = ["web", "board", "fire"]
/** In seconds: all but waiting, and what of that nobody has to do. */
const busyOf = ({ spent }: Evening) => {
  const all = spent.flatMap((each) => Object.entries(each) as [Does, number][])
  const sum = (isSo: (does: Does) => boolean) =>
    all.reduce((sum, [does, steps]) => (isSo(does) ? sum + steps : sum), 0) /
    CONFIG.stepsPerSecond
  return {
    must: sum(
      (does) => !["idle", "thinks"].includes(does) && !CHORES.includes(does),
    ),
    chores: sum((does) => CHORES.includes(does)),
    all: sum(() => true),
  }
}

const DAYS = ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"]

export type Game = Readonly<{
  player: PlayerKind
  players: 1 | 2
  plan: string
  seed: number
  evenings: readonly Evening[]
  /** What the bots couldn't get at, and how often. */
  failed: Readonly<Record<string, number>>
}>

const starsIn = ({ stays }: Evening) => stays.map(({ stars }) => stars)

const pad = (text: string | number, width = 9) => String(text).padStart(width)

/** What is theirs in the end: after the shop, without what they owe, and with what guests do. */
const worthOf = ({ kept, owed, unpaid }: Evening) => kept - owed + unpaid

type Column = readonly [
  name: string,
  of: (each: Evening) => number,
  digits?: number,
]
const shareOf = (kind: "must" | "chores") => (each: Evening) =>
  (100 * busyOf(each)[kind]) / Math.max(1, busyOf(each).all)
const eatenOf = ({ good = 0, burnt = 0, late = 0, cold = 0 }: Meals) =>
  good + burnt + late + cold
/** Each is an average, and `+-` how far off that may be, as a standard error. */
const COLUMNS: readonly Column[] = [
  ["nights", ({ nights }) => nights],
  ["taken", ({ taken }) => taken],
  ["earned", ({ earned }) => earned],
  ["bill", ({ bill }) => bill],
  // What is left of the money, or still owed if it is below 0
  ["after", ({ after, owed }) => after - owed],
  ["spent", ({ after, kept }) => after - kept],
  ["unpaid", ({ unpaid }) => unpaid],
  ["all", worthOf],
  ["rooms", ({ rooms }) => rooms, 1],
  ["sleep", ({ sleeping }) => sleeping, 1],
  ["came", ({ tally }) => tally.came, 1],
  ["gaveUp", ({ tally }) => tally.gaveUp, 1],
  ["wishes", ({ tally }) => tally.wishes, 1],
  ["late", ({ tally }) => tally.late, 1],
  ["stalled", ({ stalled }) => stalled],
  // Breakfasts: hot and in time, in all, and those that never came
  ["good", ({ meals }) => meals.good ?? 0, 1],
  ["eaten", ({ meals }) => eatenOf(meals), 1],
  ["never", ({ meals }) => meals.none ?? 0, 1],
  ["must%", shareOf("must")],
  ["chores%", shareOf("chores")],
  // For how much of the day three things or more can't wait
  ["three%", ({ tally }) => (100 * sum(tally.pressing.slice(3))) / tally.up],
]
const WITH_ERROR = ["after", "all"]

const errorOf = (all: readonly number[]) => spread(all) / Math.sqrt(all.length)

const print = (games: readonly Game[], lastDay: number) => {
  const heads = COLUMNS.flatMap(([name]) =>
    WITH_ERROR.includes(name) ? [name, "+-"] : [name],
  )
  console.log(
    pad("", 5) + [...heads, "stars"].map((each) => pad(each, 8)).join(""),
  )
  for (let day = 0; day <= lastDay; day += 1) {
    const all = games.map(({ evenings }) => evenings[day])
    const cells = COLUMNS.flatMap(([name, of, digits = 0]) => {
      const each = all.map(of)
      return WITH_ERROR.includes(name)
        ? [mean(each).toFixed(0), errorOf(each).toFixed(0)]
        : [mean(each).toFixed(digits)]
    })
    const stars = mean(all.flatMap(starsIn)).toFixed(1)
    console.log(
      pad(DAYS[day % DAYS.length], 5) +
        [...cells, stars].map((each) => pad(each, 8)).join(""),
    )
  }
  for (let day = 0; day <= lastDay; day += 1) {
    const times: Record<string, number> = {}
    for (const { evenings } of games)
      for (const id of evenings[day].bought) {
        const [what] = id.split(":")
        times[what] = (times[what] ?? 0) + 1
      }
    const list = Object.entries(times).map(([what, n]) => `${what} ${n}`)
    if (list.length > 0)
      console.log(
        `${pad(DAYS[day % DAYS.length], 5)}  bought, in how many games: ${list.join(", ")}`,
      )
  }
}

/** What each thing in the shop is there to make quicker. */
const HELPS: Readonly<Record<string, readonly Does[]>> = {
  ...{ goodBroom: ["web"], betterMop: ["mud"], doormat: ["mud"] },
  ...{ properPlunger: ["toilet"], fuseLabels: ["fuses"], longCord: ["phone"] },
  ...{ biggerBins: ["bags"], bigCoffeeMachine: ["coffee"] },
  basket: ["freeRoom", "madeUp", "laundry"],
}

/** What a day is worth on average from Sunday on, once a thing could be had on Saturday. */
const perDay = ({ evenings }: Game, thing: string) => {
  const own = HELPS[thing] ?? []
  const later = evenings.filter(({ day }) => day >= 2)
  const saturday = evenings.find(({ day }) => day === 1)!
  const taken = later.reduce((sum, each) => sum + each.taken, 0)
  return {
    // For the nights from Saturday on, with the stars of who slept them, paid or not. The
    // pay of Sally isn't taken off.
    money:
      (taken + later.at(-1)!.unpaid - saturday.unpaid) /
      Math.max(1, later.length),
    must: mean(later.map((each) => busyOf(each).must)),
    own: mean(
      later.map(
        ({ spent }) =>
          sum(spent.flatMap((each) => own.map((does) => each[does] ?? 0))) /
          CONFIG.stepsPerSecond,
      ),
    ),
    stars: mean(later.flatMap(starsIn)),
  }
}

/** All that can be played in a process of its own. */
export const PLAYS = {
  ...{ game: playGame, event: playEvent, town: playTown },
  first: playFourDays,
} as const
type Plays = typeof PLAYS

/** Plays them in whatever order, and gives them back in this one. */
export type PlayAll = <Kind extends keyof Plays>(
  kind: Kind,
  specs: readonly Parameters<Plays[Kind]>[0][],
) => Promise<readonly ReturnType<Plays[Kind]>[]>

export const count = async (args: readonly string[], playAll: PlayAll) => {
  const flags = args.filter((each) => each.startsWith("--"))
  const flag = (name: string) =>
    flags.flatMap((each) =>
      each.startsWith(`--${name}=`) ? [each.slice(name.length + 3)] : [],
    )
  const [what = "evenings", which, seeds = "1-4"] = args.filter(
    (each) => !each.startsWith("--"),
  )
  if (what === "saturday") return printSaturday(Number(which ?? 3))
  const [from, to] = seeds.split("-").map(Number)
  const all = Array.from(
    { length: (to ?? from) - from + 1 },
    (_, i) => from + i,
  )
  if (what === "kitchen") {
    const heads = ["orders", "good", "bad", "never", "food $", "taken $"]
    const more = ["stars", "sleep", "gaveUp", "cooks s", "idle s"]
    console.log(
      pad("a day, with", 48) +
        [...heads, ...more].map((each) => pad(each)).join(""),
    )
    const [player = "careful"] = flag("player") as PlayerKind[]
    for (const rooms of (flag("rooms")[0] ?? "5").split(",").map(Number))
      for (const menu of (which ?? "none").split(",")) {
        const days = all.flatMap((seed) =>
          playKitchen(PLAYERS[player], { seed, rooms, menu }),
        )
        const of = (value: (day: KitchenDay) => number, digits = 1) =>
          pad(mean(days.map(value)).toFixed(digits))
        console.log(
          pad(`${rooms} rooms, ${menu}`, 48) +
            of(({ meals }) => eatenOf(meals) + (meals.none ?? 0)) +
            of(({ meals }) => meals.good ?? 0) +
            of(({ meals }) => eatenOf(meals) - (meals.good ?? 0)) +
            of(({ meals }) => meals.none ?? 0) +
            of(({ food }) => food, 0) +
            of(({ taken }) => taken, 0) +
            of(({ stars }) => stars, 2) +
            of(({ sleeping }) => sleeping) +
            of(({ gaveUp }) => gaveUp) +
            of(({ cooks }) => cooks, 0) +
            of(({ idle }) => idle, 0),
        )
      }
    return
  }
  if (what === "first") {
    const [only] = flag("player")
    const builds = PROJECT_IDS.find((id) => id === flag("builds")[0])
    for (const kind of Object.keys(KINDS) as KindId[]) {
      if (only !== undefined && only !== kind) continue
      for (const players of [1, 2] as const) {
        if (flag("players").length > 0 && flag("players")[0] !== `${players}`)
          continue
        const specs = all.map((seed) => ({
          ...({ kind, players, seed, days: Number(which ?? 4) } as const),
          builds,
        }))
        console.log(`\n${kind}, ${players} playing, ${all.length} games`)
        printFourDays(await playAll("first", specs))
      }
    }
    return
  }
  const kinds = (Object.keys(PLAYERS) as PlayerKind[]).filter(
    (each) => flag("player").length === 0 || flag("player").includes(each),
  )
  if (what === "town") {
    const players = flag("players")[0] === "2" ? 2 : 1
    for (const kind of kinds) {
      const specs = all.map((seed) => ({
        ...({ kind, players, seed, days: Number(which ?? 2) } as const),
      }))
      console.log(`\n${players} ${kind}, so much of a day for each`)
      printTown(await playAll("town", specs))
    }
    return
  }
  if (what === "chef") {
    const [least, most] = (which ?? "1-6").split("-").map(Number)
    const counts = Array.from(
      { length: (most ?? least) - least + 1 },
      (_, i) => least + i,
    )
    return printChef(kinds, counts, all, menuOf(flag("menu")[0] ?? "none"))
  }
  const [until = "5"] = flag("until")
  const lastDay = Number(until)
  const specsFor = (player: PlayerKind, plan: string, isFree = false) =>
    all.map((seed): Spec => ({
      ...{ player, plan, seed, lastDay },
      players: flag("players")[0] === "2" ? 2 : 1,
      ...(flags.includes("--tends-bar") && { tendsBar: true as const }),
      ...(isFree && { isFree }),
      sets: Object.fromEntries(
        flag("set").map((each) => {
          const [path, value] = each.split("=")
          return [path, Number(value)]
        }),
      ),
    }))
  if (what === "events") {
    const names =
      which && which !== "all"
        ? which.split(",")
        : LATER_EVENTS.map(({ id }) => id)
    const players = flag("players")[0] === "2" ? 2 : 1
    for (const player of kinds) {
      const specs = names.flatMap((event) =>
        all.map((seed): EventSpec => ({ event, player, players, seed })),
      )
      const outcomes = await playAll("event", specs)
      printEvents(names, outcomes, all.length)
      for (const file of flag("json"))
        writeFileSync(file, JSON.stringify({ names, outcomes }))
    }
    return
  }
  const games: Game[] = []
  if (what === "evenings") {
    const plans = (which ?? Object.keys(PLANS).join(",")).split(",")
    const rows = kinds.flatMap((player) =>
      plans.map((plan) => ({ player, plan })),
    )
    games.push(
      ...(await playAll(
        "game",
        rows.flatMap(({ player, plan }) => specsFor(player, plan)),
      )),
    )
    rows.forEach(({ player, plan }, i) => {
      const those = games.slice(i * all.length, (i + 1) * all.length)
      const who = those[0].players === 2 ? `two ${player}` : player
      console.log(`\n${who}, buys ${plan}, ${those.length} games`)
      print(those, lastDay)
      printDays(those)
    })
  } else {
    const things =
      which && which !== "all"
        ? which.split(",")
        : [...itemsIn(CONFIG), ...innItemsIn(CONFIG), ...extrasIn(CONFIG)]
    const [has = "nothing"] = flag("with")
    for (const player of kinds) {
      const plans = things.map((thing) =>
        has === "nothing" ? thing : `${has}+${thing}`,
      )
      const those = await playAll(
        "game",
        [has, ...plans].flatMap((plan) => specsFor(player, plan, true)),
      )
      games.push(...those)
      const base = those.slice(0, all.length)
      const heads = ["money", "seconds", "own work", "stars"].flatMap(
        (each) => [...[each, "+-"]],
      )
      console.log(`\n${player} with ${has}, a day more or less from Sunday on`)
      console.log(pad("", 28) + heads.map((each) => pad(each)).join(""))
      things.forEach((thing, row) => {
        const its = those.slice((row + 1) * all.length, (row + 2) * all.length)
        const differs = (of: "money" | "must" | "own" | "stars") => {
          const each = its.map(
            (game, i) => perDay(game, thing)[of] - perDay(base[i], thing)[of],
          )
          return [mean(each), errorOf(each)].map((n) => pad(n.toFixed(1)))
        }
        console.log(
          pad(thing, 28) +
            (["money", "must", "own", "stars"] as const)
              .flatMap(differs)
              .join(""),
        )
      })
    }
  }
  const failed: Record<string, number> = {}
  for (const game of games)
    for (const [does, times] of Object.entries(game.failed))
      failed[does] = (failed[does] ?? 0) + times
  if (Object.keys(failed).length > 0)
    console.log("\nWhat the bot couldn't get at:", JSON.stringify(failed))
  for (const file of flag("json"))
    writeFileSync(file, games.map((each) => JSON.stringify(each)).join("\n"))
}
