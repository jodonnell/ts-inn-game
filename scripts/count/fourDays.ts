import { airIs } from "@/src/game/sim/air"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { openingInTown } from "@/src/game/sim/opening"
import { portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { burnsInADay, TANK } from "@/src/game/sim/generator"
import { innHas } from "@/src/game/sim/storeroom"
import { REGULAR_IDS, regularIn } from "@/src/game/sim/stories/regulars"
import { servedToday } from "@/src/game/sim/tonight"
import { tick } from "@/src/game/sim/tick"
import type { LootId } from "@/src/outside/town/sim/place"
import { dayOf, timeOf } from "@/src/sim/clock"
import type { Dish } from "@/src/sim/dinner"
import { moneyOf } from "@/src/sim/money"
import { isPowerOut } from "@/src/sim/power"
import { projectsOf, type ProjectId } from "@/src/sim/projects"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import type { Does } from "./bot"
import { CAREFUL, SLOPPY, seatsFor } from "./games"
import { Keeper, type Kind } from "./keeper"
import { CLUMSY, NEAT } from "./street"
import { Standstill } from "./standstill"
import { Team } from "./team"

/*
 * The first days of a game with a town, from the opening on, by bots that do all of it: nothing
 * in the state is set by hand. What each day came to is counted.
 */

export const KINDS = {
  careful: {
    ...{ habits: CAREFUL, style: NEAT },
    goes: { daysAhead: 2, trips: 2 },
  },
  clumsy: {
    ...{ habits: SLOPPY, style: CLUMSY },
    goes: { daysAhead: 1.2, trips: 1 },
  },
} as const satisfies Readonly<Record<string, Kind>>
export type KindId = keyof typeof KINDS

export type FourSpec = Readonly<{
  kind: KindId
  players: 1 | 2
  seed: number
  days: number
  /** What they would build before all else, if not the kitchen. */
  builds?: ProjectId
}>

export type FourDay = Readonly<{
  day: number
  /** How long it was in steps, and for how many of them there was no light, or bad air. */
  steps: number
  dark: number
  badAir: number
  /** Trips by all players, how many of them fell, and what they brought. */
  trips: number
  falls: number
  brought: readonly LootId[]
  /** Guests with a room as it began, who got one on it, who gave up, and who left. */
  guests: number
  taken: number
  gaveUp: number
  left: number
  /** In the evening. */
  money: number
  food: number
  water: number
  /** For how many days there is fuel, with what is in cans. */
  fuel: number
  /** How many guest rooms aren't boarded up. */
  rooms: number
  /** Stages that were finished, as "kitchen 1". */
  built: readonly string[]
  /** What came up, and who lives here. */
  events: readonly string[]
  residents: readonly string[]
  hasDined: boolean
  /** What there was for dinner, if there was any. */
  dinner: Dish | null
  /** Steps by what they went on, for each player. Those outside are "out", and asleep "asleep". */
  spent: readonly Readonly<Partial<Record<Does | "out" | "asleep", number>>>[]
}>
export type FourDays = Readonly<{
  spec: FourSpec
  /** From the first step to the first morning. */
  opening: number
  days: readonly FourDay[]
  /** What one was at for whom nothing has gone on for hours, if that ever was. */
  stuck: string | null
  failed: Readonly<Record<string, number>>
}>

type Writable<T> = { -readonly [Key in keyof T]: T[Key] }
const blank = (day: number, players: number): Writable<FourDay> => ({
  ...{ day, steps: 0, dark: 0, badAir: 0, trips: 0, falls: 0, brought: [] },
  ...{ guests: 0, taken: 0, gaveUp: 0, left: 0, money: 0, food: 0, water: 0 },
  ...{
    fuel: 0,
    rooms: 0,
    built: [],
    events: [],
    residents: [],
    ...{ hasDined: false, dinner: null },
  },
  spent: Array.from({ length: players }, () => ({})),
})

const today = (state: WholeState) =>
  dayOf(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
/** Six hours of the clock, or 4 minutes. */
const FOR_GOOD = 4500
/** No opening takes as long. */
const LONGEST_OPENING = 20 * 600

/** What is new in a step, for its day. */
const see = (day: Writable<FourDay>, was: WholeState, now: WholeState) => {
  const steps = now.step - was.step
  day.steps += steps
  if (isPowerOut(now)) day.dark += steps
  if (airIs(now) !== "good") day.badAir += steps
  const town = now.town!
  if (town.people !== was.town!.people)
    for (const id of Object.keys(town.people))
      if (town.people[id].at !== was.town!.people[id].at) {
        if (town.people[id].at === "street") day.trips += 1
        else {
          const { kind, brought } = town.news![id]
          if (kind === "down" || kind === "dawn") day.falls += 1
          day.brought = [...day.brought, ...brought]
        }
      }
  if (now.guests !== was.guests) {
    const known = new Map(was.guests.map((each) => [each.id, each]))
    for (const guest of now.guests) {
      const before = known.get(guest.id)
      known.delete(guest.id)
      if (guest.room !== null && !before?.room) day.taken += 1
      const givesUp = guest.says?.line === "givesUp"
      if (givesUp && before?.says?.line !== "givesUp") day.gaveUp += 1
    }
    for (const gone of known.values()) if (gone.room !== null) day.left += 1
  }
  if (now.projects !== was.projects)
    for (const [id, { stage }] of projectsOf(was))
      if ((now.projects?.[id]?.stage ?? Infinity) > stage)
        day.built = [...day.built, `${id} ${stage + 1}`]
  if (town.stories?.regulars !== was.town!.stories?.regulars)
    for (const id of REGULAR_IDS)
      if (
        regularIn(now, id).does === "here" &&
        regularIn(was, id).does !== "here"
      )
        day.events = [...day.events, `${id} is back`]
  if (town.events !== was.town!.events)
    for (const id of Object.keys(town.events ?? {}))
      if (
        id !== "talks" &&
        !day.events.includes(id) &&
        !(was.town!.events && id in was.town!.events)
      )
        day.events = [...day.events, id]
}

/** What there is as it ends. */
const sumUp = (day: Writable<FourDay>, state: WholeState) => {
  const town = state.town!
  day.money = moneyOf(state)
  day.food = portionsOf(town)
  day.water = portionsOf(town, "water")
  const cans =
    innHas(town, "fuel") * TANK.can + innHas(town, "littleFuel") * TANK.small
  day.fuel = (town.tank + cans) / burnsInADay(state)
  day.rooms =
    Object.keys(worldOf(innWorld, state).guestRooms).length -
    state.closedRooms.length
  day.residents = Object.keys(town.residents)
  day.hasDined = town.hasDined === true
  day.dinner = servedToday(state, TOWN_CONFIG)
}

export const playFourDays = (spec: FourSpec): FourDays => {
  const { kind: of, players, seed, days: many, builds } = spec
  const kind = { ...KINDS[of], goes: { ...KINDS[of].goes, builds } }
  const seats = seatsFor(players)
  const team = new Team()
  const keepers = seats.map(
    (id, i) => new Keeper(id, i === 0, kind, seed + i * 104729, team),
  )
  let state = openingInTown(innWorld, { seed, players: seats })
  const inputs = () =>
    Object.fromEntries(keepers.map((each) => [each.id, each.play(state)]))
  let opening = 0
  for (; state.town!.opening; opening += 1) {
    if (opening > LONGEST_OPENING)
      return { spec, opening, days: [], stuck: "the opening", failed: {} }
    state = tick(innWorld, state, inputs())
  }
  const first = today(state)
  const days: FourDay[] = []
  let day = blank(first, players)
  let stuck: string | null = null
  // Who has nothing to do may stand about for longer, but not all day.
  const still = seats.map(() => ({
    busy: new Standstill(FOR_GOOD),
    idle: new Standstill(2 * FOR_GOOD),
  }))
  // Steps that were played: whoever falls asleep on their feet is there for a whole night at once.
  let played = 0
  while (days.length < many && stuck === null) {
    if (day.steps === 0) {
      day.guests = state.guests.filter(({ room }) => room !== null).length
      for (const each of keepers) each.spent = {}
    }
    const was = state
    state = tick(innWorld, state, inputs())
    const steps = state.step - was.step
    played += 1
    keepers.forEach((keeper, i) => {
      const { id } = keeper
      const me = state.players.find((each) => each.id === id)!
      const isAway = state.town!.people[id].at === "street"
      const spent = day.spent[i] as Record<string, number>
      if (isAway) spent.out = (spent.out ?? 0) + steps
      else if (me.inBed !== undefined)
        spent.asleep = (spent.asleep ?? 0) + steps
      const own = isAway ? state.yard!.fighters[id] : me.place
      const place = me.inBed === undefined ? own : null
      const { busy, idle } = still[i]
      const isBusy = isAway || !keeper.isIdle
      const isStuck = [
        busy.sees(isBusy ? place : null, played),
        idle.sees(place, played),
      ].includes(true)
      if (isStuck) stuck ??= keeper.describe(state)
    })
    see(day, was, state)
    if (today(state) === day.day) continue
    sumUp(day, was)
    const spent = keepers.map((each, i) => ({ ...each.spent, ...day.spent[i] }))
    days.push({ ...day, spent })
    day = blank(today(state), players)
  }
  const failed: Record<string, number> = {}
  for (const keeper of keepers)
    for (const [does, times] of Object.entries(keeper.failed))
      failed[does] = (failed[does] ?? 0) + times
  return { spec, opening, days, stuck, failed }
}
