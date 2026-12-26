import { CONFIG, type Config } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Townsperson } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { BAR, BEHIND, opens, QUIET } from "./barNight"
import { emptyInn } from "./sallysDay"
import { DAY, minutesOf } from "./saturday"

/* Evenings on which people from the town come into the bar. */

type Rules = Config["bar"]["town"]

/** The usual rules but for these. */
export const townRules = (change: Partial<Rules>): Config => ({
  ...QUIET,
  bar: { ...CONFIG.bar, town: { ...CONFIG.bar.town, ...change } },
})

/** The first evening that is no weekday, on which the game goes on as usual. */
export const SATURDAY = 1
type Evening = Readonly<{
  day?: number
  minutes?: number
  players?: Readonly<Record<string, Place>>
}>
/** The bar as it opens, or at so many minutes of a day, in an inn without guests. */
export const emptyEvening = ({
  day = SATURDAY,
  minutes = opens,
  players = { ann: BEHIND },
}: Evening = {}): GameState => {
  const inn = emptyInn(day, minutes)
  return {
    ...inn,
    players: Object.entries(players).map(([id, place]) => ({ id, place })),
    innOwns: [...inn.innOwns, "bar"],
    bar: { opensOn: 0 },
  }
}
/** The minute of the day of a state. */
export const minuteOf = (state: GameState) => minutesOf(state) % DAY

/** So many come on every evening. */
export const only = (count: number): Rules["come"] => ({
  ...{ byWord: CONFIG.bar.town.come.byWord.map(() => count), begins: 1 },
  ...{ weekend: 100, alone: 100, most: count },
})
const TOWN = townRules({})

export const townIn = ({ bar }: GameState): readonly Townsperson[] =>
  bar?.town?.people ?? []
export const sitting = (state: GameState) =>
  townIn(state).filter(({ does }) => does === "sits")
export const townInBar = (state: GameState) =>
  townIn(state).filter(({ place }) => roomAt(world, place) === BAR)

/** All states from one until something is so, or until the day is over. */
export const playUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  config: Config = TOWN,
): readonly GameState[] => {
  const states = [start]
  const latest = (Math.floor(minutesOf(start) / DAY) + 1) * DAY
  for (let state = start; !isSo(state) && minutesOf(state) < latest;) {
    state = tick(world, state, {}, config)
    states.push(state)
  }
  return states
}
export const last = (states: readonly GameState[]) => states.at(-1)!

/** Somebody from the town who waits at the first stool, behind which ann stands. */
export const waitingFromTown = (
  change: Partial<Townsperson> = {},
  start: GameState = emptyEvening({ minutes: opens + 60 }),
): GameState => {
  const [seat] = world.barSeats!
  const who: Townsperson = {
    ...{ id: "town-1-1", look: CONFIG.bar.town.looks.from, seat: seat.id },
    ...{ place: seat.down, does: "sits", since: start.step },
    bar: { day: SATURDAY, most: 3, wants: "whiskey", since: start.step },
    ...change,
  }
  const town = {
    ...{ random: 1, day: SATURDAY, came: 1, word: 1, people: [who] },
    next: SATURDAY * DAY + opens + 2 * 60,
  }
  return { ...start, bar: { ...start.bar!, town } }
}
