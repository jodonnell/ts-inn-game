import { minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import type { Config } from "@/src/sim/config"
import { gameFrom, type LaterDayOptions } from "@/src/sim/laterDay"
import { withKitchen } from "@/src/sim/tryingOut"
import { menuWith } from "@/src/sim/menu"
import type { Guest } from "@/src/sim/state"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { WholeState } from "./state"
import { placeOf, roomAt, type World } from "@/src/sim/world"
import { spotInBed, bedOf } from "@/src/sim/beds"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { FIRST_DAY, TOWN_CONFIG } from "./config"
import { LOOT } from "@/src/outside/town/sim/gives"
import { DAY as HOURS } from "@/src/outside/town/sim/hours"
import { tankAtFirst } from "./generator"
import { seated, withoutTheirCalls } from "./home"
import { goOut } from "./leaving"
import { lobbySeats } from "./places"
import { withWorkToDo } from "./projects"
import { weatherFrom } from "./weather"
import type { Town } from "./state"

/*
 * A game to try out the town in: see laterDay.ts for others of that kind. It begins on an
 * afternoon in an inn with a few guests, and with a kitchen if that is asked for, one of whom is hurt, and another has
 * heard somebody knock. None of it is ever saved.
 */

/** When on its day it begins. */
const BEGINS = 15 * 60 + 30

/** What lasts for some days, for nobody to have to go out for it on the first. */
const BEGINS_WITH = { food: 3, water: 3 } as const

/** Somebody who lies in their bed, awake, and stays. */
const laidUp = (world: World, guest: Guest, now: number): Guest => {
  const bed = bedOf(world, guest.room!)!
  return {
    ...{ ...guest, plan: "stay", doing: "reading", place: spotInBed(bed, 0) },
    busyUntil: Math.floor(now) + 1200,
  }
}

/** What the day still had for a guest. */
const PLANS = [
  ...(["outing", "shift", "seat", "through", "wish", "says"] as const),
  ...(["breakfast", "alarm", "checkOutAt", "hungover"] as const),
]

const atRest = (guest: Guest): Guest => {
  const rest: Partial<Record<string, unknown>> = { ...guest }
  for (const each of PLANS) delete rest[each]
  return { ...(rest as Guest), checksOut: FIRST_DAY + 30 }
}

type Begins = Pick<LaterDayOptions, "seed" | "players"> &
  Readonly<{
    /** Which map one goes out into, if it isn't the usual one. */
    map?: MapId
    /** The inn has its kitchen already, which is to be built otherwise. */
    hasKitchen?: boolean
  }>

export const afternoonInTown = (
  world: World,
  options: Begins,
  config: Config = TOWN_CONFIG,
): WholeState => {
  const { hasKitchen = false } = options
  const prepare = (morning: WholeState): WholeState => {
    const all: WholeState = {
      ...withKitchen(world, morning),
      kitchen: { opensOn: 1, menu: menuWith(config.builtKitchenCooks, 1) },
      weather: weatherFrom(options.seed),
    }
    return withWorkToDo(world, all, hasKitchen)
  }
  const begins = FIRST_DAY * MINUTES_PER_DAY + BEGINS
  const state = gameFrom(world, options, begins, prepare, config)
  const now = timeOf(state, config)
  const [hurt, awake] = state.guests.filter(
    ({ room }) => room !== null && bedOf(world, room),
  )
  const others = state.guests.filter(({ id }) => id !== awake.id)
  const taken = new Set(others.map(({ seat }) => seat))
  const seats = lobbySeats(world).filter(({ id }) => !taken.has(id))
  const seat = seats[chance(options.seed, "teller", 0, seats.length)]
  const place = placeOf(world.rooms, {
    ...{ room: roomAt(world, world.desk), marker: "front-door" },
  })
  const town: Town = {
    ...{ seed: options.seed >>> 0, nights: 0 },
    ...(options.map && { map: options.map }),
    stock: {
      ...(Object.fromEntries(LOOT.map((each) => [each, 0])) as Town["stock"]),
      ...BEGINS_WITH,
    },
    ...{ chest: [], packs: {} },
    tank: tankAtFirst(state),
    ...{
      had: hasKitchen ? ["burner"] : [],
      bags: [],
      kept: {},
      heard: [],
      owns: [],
      meals: {},
    },
    ...{ patient: { id: hurt.id }, teller: awake.id },
    ...{ thanked: [], carries: [], talks: {}, rests: [] },
  }
  return {
    ...withoutTheirCalls({ ...state, town }, town),
    guests: state.guests.map((guest) => {
      if (guest === hurt) return laidUp(world, atRest(guest), now)
      return guest === awake ? seated(atRest(guest), seat, now) : guest
    }),
    players: state.players.map((each) => ({ ...each, place })),
  }
}

/** That evening, or the next time that it is the hour that is asked for. */
const eveningInTown = (
  world: World,
  { hour, ...options }: Begins & Readonly<{ hour?: number }>,
): WholeState => {
  const afternoon = afternoonInTown(world, options)
  const now = minutesIntoDay(timeOf(afternoon, TOWN_CONFIG), TOWN_CONFIG)
  const asked = hour === undefined ? HOURS.evening : hour * 60
  const isDawning =
    asked >= HOURS.dawn - MINUTES_PER_DAY && asked < TOWN_CONFIG.newDay
  const at = isDawning ? TOWN_CONFIG.newDay : asked
  const wait = (at - now + MINUTES_PER_DAY) % MINUTES_PER_DAY
  const left = Math.round(stepsIn(wait, TOWN_CONFIG))
  return { ...afternoon, step: afternoon.step + left }
}

/**
 * The same then, with all of them out before the front door already. While it dawns all are
 * sent home, so an hour in between is put off until it is day.
 */
export const nightInTown = (
  world: World,
  options: Begins & Readonly<{ hour?: number }>,
): WholeState => {
  const evening = eveningInTown(world, options)
  return goOut(evening, evening.town!)
}

/** The first trip of all, by itself: see firstTrip.ts in outside/town/sim. */
export const firstTripInTown = (world: World, options: Begins): WholeState => {
  const evening = eveningInTown(world, options)
  return goOut(evening, evening.town!, true)
}
