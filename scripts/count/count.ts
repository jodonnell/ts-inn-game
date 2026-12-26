import { writeFileSync } from "node:fs"
import { CONFIG } from "@/src/sim/config"
import { extrasIn } from "@/src/sim/extras"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
import type { Digs, Does, Habits } from "./bot"
import { printChef } from "./chef"
import {
  beginGame,
  beginSecondDay,
  playOn,
  PLAYERS,
  type Evening,
  type Meals,
  type Plan,
  type PlayerKind,
} from "./games"
import { menuOf, playKitchen, type KitchenDay } from "./kitchen"
import { printSaturday } from "./saturday"

/*
 * What can be asked of the count, with the seeds of the games as "1-8":
 *
 *   evenings [plans] [seeds]   the money of each evening for each plan of what to buy
 *   worth [things] [seeds]     what each thing saves or earns a day, had for nothing from
 *                              the first evening it can be on
 *   kitchen [menus] [seeds]    what a kitchen comes to a day, for menus such as juice+pancakes,
 *                              or none, with --rooms=5,10. More than 5 need --wings=1 or 2
 *   chef [orders] [seeds]      what the chef brings in on a day, by how many breakfasts are
 *                              ordered, as "2-6", with --menu=juice+trays: see chef.ts
 *   saturday [seed]            a save code from Saturday morning, for the menu: see saturday.ts
 *
 * Plans are divided by commas: one of PLANS below, or things by their ids, joined by "+"
 * and bought in that order.
 *
 *   --player=decent     only one of the two
 *   --until=9           the last day, counted from Friday, which is 0: 5 is Wednesday, as
 *                       without this, and 9 the second Sunday
 *   --from=1            begins on the evening before Saturday, with Friday put together
 *                       and not played, which saves its few seconds: see secondDay.ts
 *   --with=repair       what they have in any case, for `worth`
 *   --digs=last         they dig in the cellar: last of all, first of what can wait, or only
 *   --tends-bar          they tend the bar in the evening, once they have one
 *   --set=a.b=1         another number in CONFIG, such as innShop.doormat.price=20
 *   --wings=2           with so many wings open, of 5 rooms each: for `chef` and `kitchen`
 *   --json=file         all that was counted, besides
 */

/** All that is paid once, but rooms: what costs little first. */
const THINGS = [
  ...(["goodBroom", "longCord", "spareLinen", "properPlunger"] as const),
  ...(["fuseLabels", "doormat", "bigCoffeeMachine", "betterMop"] as const),
  ...(["basket", "runningShoes"] as const),
]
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
/** While this runs, all that is paid once is to be had for nothing. */
const withAllFree = <T>(run: () => T): T => {
  const paths = [
    ...Object.keys(CONFIG.shop).map((id) => `shop.${id}.price`),
    ...Object.keys(CONFIG.innShop).map((id) => `innShop.${id}.price`),
    ...CONFIG.repair.prices.map((_, i) => `repair.prices.${i}`),
    ...CONFIG.cellar.repairs.flatMap((_, i) =>
      ["wood", "metal"].map((of) => `cellar.repairs.${i}.${of}`),
    ),
  ]
  const before = paths.map((path) => [path, setNumber(path, 0)] as const)
  const result = run()
  for (const [path, value] of before) setNumber(path, value)
  return result
}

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
  const all = Object.entries(spent) as [Does, number][]
  const sum = (isSo: (does: Does) => boolean) =>
    all.reduce((sum, [does, steps]) => (isSo(does) ? sum + steps : sum), 0) /
    CONFIG.stepsPerSecond
  return {
    must: sum(
      (does) => !["idle", "dig"].includes(does) && !CHORES.includes(does),
    ),
    chores: sum((does) => CHORES.includes(does)),
    digs: sum((does) => does === "dig"),
    all: sum(() => true),
  }
}

const DAYS = ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"]

type Game = Readonly<{
  player: PlayerKind
  plan: string
  seed: number
  evenings: readonly Evening[]
}>

const pad = (text: string | number, width = 9) => String(text).padStart(width)

/** What is theirs in the end: after the shop, without what they owe, and with what guests do. */
const worthOf = ({ kept, owed, unpaid }: Evening) => kept - owed + unpaid

type Column = readonly [
  name: string,
  of: (each: Evening) => number,
  digits?: number,
]
const shareOf = (kind: "must" | "chores" | "digs") => (each: Evening) =>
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
  ["gaveUp", ({ gaveUp }) => gaveUp, 1],
  ["stalled", ({ stalled }) => stalled],
  // Breakfasts: hot and in time, in all, and those that never came
  ["good", ({ meals }) => meals.good ?? 0, 1],
  ["eaten", ({ meals }) => eatenOf(meals), 1],
  ["never", ({ meals }) => meals.none ?? 0, 1],
  ["must%", shareOf("must")],
  ["chores%", shareOf("chores")],
  ["digs%", shareOf("digs")],
  ["dug", ({ dug }) => dug, 1],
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
    const stars = mean(all.flatMap(({ stars }) => stars)).toFixed(1)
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
          own.reduce((sum, does) => sum + (spent[does] ?? 0), 0) /
          CONFIG.stepsPerSecond,
      ),
    ),
    stars: mean(later.flatMap(({ stars }) => stars)),
  }
}

export const count = async (args: readonly string[]) => {
  const flags = args.filter((each) => each.startsWith("--"))
  const flag = (name: string) =>
    flags.flatMap((each) =>
      each.startsWith(`--${name}=`) ? [each.slice(name.length + 3)] : [],
    )
  const [what = "evenings", which, seeds = "1-4"] = args.filter(
    (each) => !each.startsWith("--"),
  )
  const [from, to] = seeds.split("-").map(Number)
  const all = Array.from(
    { length: (to ?? from) - from + 1 },
    (_, i) => from + i,
  )
  for (const each of flag("set")) {
    const [path, value] = each.split("=")
    setNumber(path, Number(value))
  }
  if (what === "kitchen") {
    const heads = ["orders", "good", "bad", "never", "food $", "taken $"]
    const more = ["stars", "sleep", "gaveUp", "cooks s", "idle s"]
    console.log(
      pad("a day, with", 48) +
        [...heads, ...more].map((each) => pad(each)).join(""),
    )
    const [player = "decent"] = flag("player") as PlayerKind[]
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
  if (what === "saturday") return printSaturday(Number(which ?? 3))
  const players = (Object.keys(PLAYERS) as PlayerKind[]).filter(
    (each) => flag("player").length === 0 || flag("player").includes(each),
  )
  if (what === "chef") {
    const [least, most] = (which ?? "1-6").split("-").map(Number)
    const counts = Array.from(
      { length: (most ?? least) - least + 1 },
      (_, i) => least + i,
    )
    return printChef(players, counts, all, menuOf(flag("menu")[0] ?? "none"))
  }
  const [until = "5"] = flag("until")
  const lastDay = Number(until)
  const [digs] = flag("digs") as Digs[]
  const habitsOf = (player: PlayerKind): Habits => ({
    ...PLAYERS[player],
    ...(digs && { digs }),
    ...(flags.includes("--tends-bar") && { tendsBar: true as const }),
  })
  const begin = flag("from")[0] === "1" ? beginSecondDay : beginGame
  const begun = new Map<string, ReturnType<typeof beginGame>>()
  const failed: Record<string, number> = {}
  const play = (player: PlayerKind, plan: string, seed: number): Game => {
    const key = `${player} ${seed}`
    const state = begun.get(key) ?? begin(seed, habitsOf(player))
    begun.set(key, state)
    const watch = (of: Readonly<Record<string, number>>) => {
      for (const [does, times] of Object.entries(of))
        failed[does] = (failed[does] ?? 0) + times
    }
    const evenings = playOn(
      ...([state, habitsOf(player)] as const),
      { plan: planOf(plan), seed, lastDay },
      ...([CONFIG, watch] as const),
    )
    return { player, plan, seed, evenings }
  }
  const games: Game[] = []
  if (what === "evenings") {
    const plans = (which ?? Object.keys(PLANS).join(",")).split(",")
    for (const player of players)
      for (const plan of plans) {
        const those = all.map((seed) => play(player, plan, seed))
        games.push(...those)
        console.log(`\n${player}, buys ${plan}, ${those.length} games`)
        print(those, lastDay)
      }
  } else {
    const things =
      which && which !== "all"
        ? which.split(",")
        : [...itemsIn(CONFIG), ...innItemsIn(CONFIG), ...extrasIn(CONFIG)]
    for (const player of players) {
      const [has = "nothing"] = flag("with")
      const base = all.map((seed) => withAllFree(() => play(player, has, seed)))
      games.push(...base)
      const heads = ["money", "seconds", "own work", "stars"].flatMap(
        (each) => [...[each, "+-"]],
      )
      console.log(`\n${player} with ${has}, a day more or less from Sunday on`)
      console.log(pad("", 28) + heads.map((each) => pad(each)).join(""))
      for (const thing of things) {
        const those = all.map((seed) =>
          withAllFree(() =>
            play(player, has === "nothing" ? thing : `${has}+${thing}`, seed),
          ),
        )
        games.push(...those)
        const differs = (of: "money" | "must" | "own" | "stars") => {
          const each = those.map(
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
      }
    }
  }
  if (Object.keys(failed).length > 0)
    console.log("\nWhat the bot couldn't get at:", JSON.stringify(failed))
  for (const file of flag("json"))
    writeFileSync(file, games.map((each) => JSON.stringify(each)).join("\n"))
}
