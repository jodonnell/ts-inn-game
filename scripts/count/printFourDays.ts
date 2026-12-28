import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { FourDay, FourDays } from "./fourDays"

/* The first days as a table: a line for each day, on average over all games. */

/** What nobody waits for. */
const CAN_WAIT = ["idle", "web", "board"] as const

const mean = (all: readonly number[]) =>
  all.reduce((sum, each) => sum + each, 0) / Math.max(1, all.length)

/** Which share of the time that players are up nothing is pressing, in percent. */
export const nothingPressing = ({ spent }: Pick<FourDay, "spent">): number => {
  const shares = spent.map(({ asleep: _, ...up }) => {
    void _
    const all = Object.values(up).reduce((sum, each) => sum + each, 0)
    const free = CAN_WAIT.reduce((sum, each) => sum + (up[each] ?? 0), 0)
    return all === 0 ? 0 : (100 * free) / all
  })
  return mean(shares)
}

const ofDay = (steps: number) => (100 * steps) / TOWN_CONFIG.stepsPerDay
const outOf = ({ spent }: FourDay) => mean(spent.map(({ out = 0 }) => out / 20))
const asleepOf = ({ spent }: FourDay) =>
  mean(spent.map(({ asleep = 0 }) => ofDay(asleep)))

type Column = readonly [
  name: string,
  of: (day: FourDay) => number,
  digits?: number,
]
const COLUMNS: readonly Column[] = [
  ["guests", ({ guests }) => guests, 1],
  ["taken", ({ taken }) => taken, 1],
  ["gaveUp", ({ gaveUp }) => gaveUp, 1],
  ["trips", ({ trips }) => trips, 1],
  ["falls", ({ falls }) => falls, 1],
  ["money", ({ money }) => money],
  ["food", ({ food }) => food, 1],
  ["water", ({ water }) => water, 1],
  ["fuel", ({ fuel }) => fuel, 1],
  ["dark%", ({ dark }) => ofDay(dark)],
  ["air%", ({ badAir }) => ofDay(badAir)],
  ["rooms", ({ rooms }) => rooms, 1],
  ["built", ({ built }) => built.length, 1],
  ["free%", nothingPressing],
  ["out s", outOf],
  ["sleep%", asleepOf],
]
const pad = (text: string, width = 8) => text.padStart(width)

/** In how many of the games each of these was so. */
const counted = (all: readonly (readonly string[])[]): string => {
  const times = new Map<string, number>()
  for (const each of all.flat()) times.set(each, (times.get(each) ?? 0) + 1)
  return [...times]
    .toSorted(([, one], [, other]) => other - one)
    .map(([what, many]) => `${what} ${many}`)
    .join(", ")
}

export const printFourDays = (games: readonly FourDays[]) => {
  console.log(pad("day", 4) + COLUMNS.map(([name]) => pad(name)).join(""))
  const longest = Math.max(...games.map(({ days }) => days.length))
  const on = (i: number) => games.flatMap(({ days }) => days[i] ?? [])
  for (let i = 0; i < longest; i += 1)
    console.log(
      pad(String(i), 4) +
        COLUMNS.map(([, of, digits = 0]) =>
          pad(mean(on(i).map(of)).toFixed(digits)),
        ).join(""),
    )
  for (let i = 0; i < longest; i += 1) {
    const day = on(i)
    const lines = [
      ["brought", day.map(({ brought }) => brought)],
      ["built", day.map(({ built }) => built)],
      ["came up", day.map(({ events }) => events)],
      ["live here", day.map(({ residents }) => residents)],
      ["a hot dinner by then", day.map((d) => (d.hasDined ? ["yes"] : []))],
      ["for dinner", day.map(({ dinner }) => (dinner ? [dinner] : []))],
    ] as const
    for (const [name, all] of lines)
      if (all.flat().length > 0)
        console.log(`   day ${i}, ${name}: ${counted(all)}`)
  }
  const gaveUpOn = games.map(({ failed }) =>
    Object.entries(failed).flatMap(([does, times]) =>
      Array.from({ length: times }, () => does),
    ),
  )
  if (gaveUpOn.flat().length > 0)
    console.log(`   in all games, tried in vain: ${counted(gaveUpOn)}`)
  for (const { spec, stuck } of games)
    if (stuck !== null) console.log(`STUCK with seed ${spec.seed}: ${stuck}`)
}
