import type { WholeState } from "@/src/game/sim/state"
import { afternoonInTown } from "@/src/game/sim/begin"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { tick } from "@/src/game/sim/tick"
import { dayOf, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { Bot, type Does } from "./bot"
import { PLAYERS, seatsFor, type PlayerKind } from "./games"
import { Team } from "./team"
import { helpsInTown } from "./townHelps"

/*
 * Days at the inn of a game with a town, for how much of them is left over: the bots stay in
 * all day, and what they would have brought home is there from the start.
 */

export type TownSpec = Readonly<{
  kind: PlayerKind
  players: 1 | 2
  seed: number
  days: number
}>
type Spent = Readonly<Partial<Record<Does, number>>>
/** For each whole day, what each of them did, in steps. */
export type TownDays = readonly (readonly Spent[])[]

const STOCK = {
  ...{ food: 40, water: 40, fuel: 40 },
  ...{ comb: 9, soap: 9, book: 9, blanket: 9, wine: 9 },
} as const

export const playTown = ({ kind, players, seed, days }: TownSpec): TownDays => {
  const config = TOWN_CONFIG
  const team = new Team()
  const seats = seatsFor(players)
  const bots = seats.map(
    (id, i) =>
      new Bot(PLAYERS[kind], seed + i * 104729, config, id, team, helpsInTown),
  )
  let state: WholeState = afternoonInTown(innWorld, { seed, players: seats })
  const { town } = state
  state = {
    ...state,
    town: { ...town!, nights: 1, stock: { ...town!.stock, ...STOCK } },
  }
  const today = () => dayOf(timeOf(state, config), config)
  const first = today() + 1
  const all: Spent[][] = []
  while (today() < first + days) {
    const day = today()
    for (const bot of bots) bot.spent = {}
    while (today() === day) {
      const inputs = Object.fromEntries(
        bots.map((bot) => [bot.id, bot.play(state, () => null)]),
      )
      state = tick(innWorld, state, inputs)
    }
    if (day >= first) all.push(bots.map(({ spent }) => spent))
  }
  return all
}

const LEFT: readonly Does[] = ["idle"]
/** What can wait for days, and is only done with nothing else to do. */
const FILLS: readonly Does[] = ["web", "board", "thinks"]

/** How much of a day is left over, and what the rest goes on. */
export const printTown = (games: readonly TownDays[]) => {
  const days = games.flat().flat()
  const mean = (isOne: (does: Does) => boolean) =>
    days
      .flatMap((spent) => Object.entries(spent) as [Does, number][])
      .filter(([does]) => isOne(does))
      .reduce((sum, [, steps]) => sum + steps, 0) /
    days.length /
    20
  const whole = mean(() => true)
  const line = (name: string, seconds: number) =>
    console.log(
      `${name.padEnd(12)}${seconds.toFixed(0).padStart(6)} s${((100 * seconds) / whole).toFixed(0).padStart(5)} %`,
    )
  line("up", whole)
  line(
    "left over",
    mean((does) => LEFT.includes(does)),
  )
  line(
    "can wait",
    mean((does) => FILLS.includes(does)),
  )
  const kinds = [...new Set(days.flatMap((spent) => Object.keys(spent)))]
  for (const kind of kinds.toSorted())
    line(
      `  ${kind}`,
      mean((does) => does === kind),
    )
}
