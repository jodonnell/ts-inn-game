import type { Config } from "@/src/sim/config"
import { isSleepingOff } from "@/src/sim/bedtime"
import { stepsIn } from "@/src/sim/clock"
import { isFireLow } from "@/src/sim/fire"
import { isPowerOut } from "@/src/sim/power"
import { isAtFrontDesk } from "@/src/sim/standing"
import type { Guest } from "@/src/sim/state"
import type { LootId } from "@/src/outside/town/sim/place"
import { airIs, isOnBattery } from "./air"
import { isOut } from "./people"
import { batteryOf } from "./scrubber"
import type { WholeState } from "./state"

/*
 * What went on at the inn while somebody was out: who waits, who left, and what went out. It is
 * told with their news, once they are home and up.
 */

/**
 * How the inn was as somebody went out: who had a room, or waited for one, with whoever has
 * come since, and what was out already.
 */
export type Before = Readonly<{
  guests: Readonly<Record<string, string | null>>
  isDark?: true
  isFireLow?: true
  isAirBad?: true
  /** What the guests have taken along since, if there was no air left: see noAir.ts. */
  lost?: readonly LootId[]
}>
export type Meanwhile = Readonly<{
  /** How many stand at the desk now. */
  waits: number
  /** The phone rings now. */
  rings?: true
  /** The rooms of those who are gone, */
  left: readonly string[]
  /** and how many are who waited for one in vain. */
  gaveUp: number
  out: readonly ("power" | "fire" | "air")[]
  /** For how many hours the scrubber still runs by itself, if it does. */
  battery?: number
}>

/** Who has a room and doesn't leave it already, or waits for one. */
const isFor = ({ room, plan }: Guest) =>
  plan === "wait" || (room !== null && plan !== "leave")

/** How it is as they leave. */
export const beforeOf = (state: WholeState, config: Config): Before => ({
  guests: Object.fromEntries(
    state.guests.filter(isFor).map(({ id, room }) => [id, room]),
  ),
  ...(isPowerOut(state) && { isDark: true }),
  ...(isFireLow(state, config) && { isFireLow: true }),
  ...(airIs(state) !== "good" && { isAirBad: true }),
})

/** The state with whoever has come since in what is known of it. */
export const watched = (state: WholeState): WholeState => {
  const { town, guests } = state
  if (!town?.before) return state
  const since = Object.entries(town.before).map(([id, before]) => {
    const come = guests.filter(
      (guest) => isFor(guest) && !Object.hasOwn(before.guests, guest.id),
    )
    if (come.length === 0) return [id, before] as const
    const more = Object.fromEntries(come.map(({ id, room }) => [id, room]))
    return [id, { ...before, guests: { ...before.guests, ...more } }] as const
  })
  if (since.every(([id, each]) => each === town.before![id])) return state
  return { ...state, town: { ...town, before: Object.fromEntries(since) } }
}

export const meanwhileIn = (
  state: WholeState,
  { guests, isDark, isFireLow: wasLow, isAirBad }: Before,
  config: Config,
): Meanwhile => {
  const isThere = (id: string) =>
    state.guests.some((each) => each.id === id && each.plan !== "leave")
  const gone = Object.entries(guests).filter(([id]) => !isThere(id))
  return {
    waits: state.guests.filter(isAtFrontDesk).length,
    ...(state.phone.rings && { rings: true }),
    left: gone.flatMap(([, room]) => (room === null ? [] : [room])),
    gaveUp: gone.filter(([, room]) => room === null).length,
    out: [
      ...(isPowerOut(state) && !isDark ? (["power"] as const) : []),
      ...(isFireLow(state, config) && !wasLow ? (["fire"] as const) : []),
      ...(airIs(state) !== "good" && !isAirBad ? (["air"] as const) : []),
    ],
    ...(isOnBattery(state) && {
      battery: Math.ceil(batteryOf(state) / stepsIn(60, config)),
    }),
  }
}

/** The state with the news of it for each who is home by now and doesn't sleep off a fall. */
export const withMeanwhile = (
  state: WholeState,
  config: Config,
): WholeState => {
  const { town, players } = state
  if (!town?.before) return state
  const isTold = (id: string) => {
    const player = players.find((each) => each.id === id)
    return !isOut(state, id) && !(player && isSleepingOff(player))
  }
  const all = Object.entries(town.before)
  const told = all.filter(([id]) => isTold(id))
  if (told.length === 0) return state
  const left = all.filter(([id]) => !isTold(id))
  // It is shown anew, as that they fell was long ago for who has slept since.
  const news = told.flatMap(([id, before]) => {
    const own = town.news?.[id]
    const meanwhile = meanwhileIn(state, before, config)
    if (!own) return []
    const { lost } = before
    const now = { ...own, meanwhile, at: state.step, ...(lost && { lost }) }
    return [[id, now] as const]
  })
  const { before: _, ...rest } = town
  void _
  return {
    ...state,
    town: {
      ...rest,
      ...(left.length > 0 && { before: Object.fromEntries(left) }),
      ...(town.news && {
        news: { ...town.news, ...Object.fromEntries(news) },
      }),
    },
  }
}
