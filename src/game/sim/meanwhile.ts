import type { Config } from "@/src/sim/config"
import { isSleepingOff } from "@/src/sim/bedtime"
import { isFireLow } from "@/src/sim/fire"
import { isPowerOut } from "@/src/sim/power"
import { isAtFrontDesk } from "@/src/sim/standing"
import type { Guest } from "@/src/sim/state"
import type { Town, WholeState } from "./state"

/*
 * What went on at the inn while nobody was there: who waits, who left, and what went out. It is
 * told with the news, once somebody is home and up.
 */

export type Before = NonNullable<Town["before"]>
export type Meanwhile = Readonly<{
  /** How many stand at the desk now. */
  waits: number
  /** The phone rings now. */
  rings?: true
  /** The rooms of those who are gone, */
  left: readonly string[]
  /** and how many are who waited for one in vain. */
  gaveUp: number
  out: readonly ("power" | "fire")[]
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
})

/** The state with whoever has come since in what is known of it. */
export const watched = (state: WholeState): WholeState => {
  const { town, guests } = state
  if (!town?.before) return state
  const { before } = town
  const come = guests.filter(
    (guest) => isFor(guest) && !Object.hasOwn(before.guests, guest.id),
  )
  if (come.length === 0) return state
  const more = Object.fromEntries(come.map(({ id, room }) => [id, room]))
  const known = { ...before, guests: { ...before.guests, ...more } }
  return { ...state, town: { ...town, before: known } }
}

export const meanwhileIn = (state: WholeState, config: Config): Meanwhile => {
  const { guests, isDark, isFireLow: wasLow } = state.town!.before!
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
    ],
  }
}

/** The state with the news of it, as soon as somebody is home who doesn't sleep off a fall. */
export const withMeanwhile = (
  state: WholeState,
  config: Config,
): WholeState => {
  const { town, players } = state
  if (!town?.before || town.night || players.every(isSleepingOff)) return state
  const { before: _, news, ...rest } = town
  void _
  // It is shown anew, as that they fell was long ago for who has slept since.
  const told = { meanwhile: meanwhileIn(state, config), at: state.step }
  return {
    ...state,
    town: { ...rest, ...(news && { news: { ...news, ...told } }) },
  }
}
