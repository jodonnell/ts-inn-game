import { CALLER } from "@/src/sim/booked"
import { withoutCall } from "@/src/sim/bookings"
import { minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import type { Config } from "@/src/sim/config"
import { gameFrom, type LaterDayOptions } from "@/src/sim/laterDay"
import { soberedUp } from "@/src/sim/hangovers"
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
import { seated } from "./home"
import { goOut } from "./leaving"
import { allAtInn } from "./people"
import { lobbySeats } from "./places"
import { withWorkToDo } from "./projects"
import { weatherFrom } from "./weather"
import type { Town } from "./state"

/*
 * A game to try out the town in: see laterDay.ts for others of that kind. It begins on an
 * afternoon in an inn with a few guests, one of whom has heard somebody hammer. It has a kitchen if
 * that is asked for. None of it is ever saved.
 */

/** When on its day it begins. */
const BEGINS = 15 * 60 + 30

/** What lasts for some days, for nobody to have to go out for it on the first. */
const BEGINS_WITH = { food: 3, water: 3 } as const

/** Somebody who reads in their bed until the next day, whichever hour of the night is asked for. */
const inTheirRoom = (world: World, guest: Guest, now: number): Guest => {
  const bed = bedOf(world, guest.room!)!
  return {
    ...{ ...guest, plan: "stay", doing: "reading", place: spotInBed(bed, 0) },
    busyUntil: Math.floor(now) + 1200,
  }
}

/** What the day still had for a guest. */
const PLANS = [
  ...(["outing", "shift", "seat", "through", "wish", "says"] as const),
  ...(["breakfast", "alarm", "checkOutAt", "hungover", "abed"] as const),
]

const atRest = (guest: Guest): Guest => {
  const rest: Partial<Record<string, unknown>> = { ...guest }
  for (const each of PLANS) delete rest[each]
  const awake = rest as Guest
  // Early on the day they may still have been asleep.
  const tired = { ...awake.tired, isFalling: false }
  return { ...awake, tired, checksOut: FIRST_DAY + 30 }
}

/** For something to be tried out all is built, but what these make better is as it was found. */
const FOUND = { stage: 0, work: 0 } as const
const AS_FOUND = { shelves: FOUND, barrel: FOUND, scrubber: FOUND } as const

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
  /** When it begins instead, and how the morning before is changed, to try something out. */
  trial?: Readonly<{
    begins: number
    prepare: (morning: WholeState) => WholeState
  }>,
): WholeState => {
  const { hasKitchen = trial !== undefined } = options
  const prepare = (morning: WholeState): WholeState => {
    const next: WholeState = {
      ...withKitchen(world, morning),
      kitchen: { opensOn: 1, menu: menuWith(config.builtKitchenCooks, 1) },
      weather: weatherFrom(options.seed),
      // Nothing goes wrong on it.
      troubles: { ...morning.troubles, day: FIRST_DAY },
    }
    return trial
      ? trial.prepare({ ...next, projects: AS_FOUND })
      : withWorkToDo(world, next, hasKitchen)
  }
  const begins = trial?.begins ?? FIRST_DAY * MINUTES_PER_DAY + BEGINS
  const state = gameFrom(world, options, begins, prepare, config)
  const now = timeOf(state, config)
  // In an inn that is empty for something to be tried out, nobody is either.
  const [reads, awake] = state.guests.filter(
    ({ room }) => room !== null && bedOf(world, room),
  ) as (Guest | undefined)[]
  const others = state.guests.filter((each) => each !== awake)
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
    ...{ had: hasKitchen ? ["burner"] : [], bags: [], heard: [] },
    ...{ owns: [], meals: {}, people: allAtInn(options.players) },
    ...(awake && { teller: awake.id }),
    ...{ residents: {}, carries: [], talks: {}, rests: [] },
  }
  const { rings, ...phone } = state.phone
  return {
    ...{ ...state, town },
    // It may go on at a later hour, by which nobody of the house has rung.
    phone: { ...phone, calls: phone.calls.filter(({ by }) => !by) },
    ...(rings?.by === CALLER && { bookings: withoutCall(state.bookings) }),
    guests: state.guests.map((guest) => {
      if (guest === reads) return inTheirRoom(world, atRest(guest), now)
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
  const step = afternoon.step + left
  const later = timeOf({ ...afternoon, step }, TOWN_CONFIG)
  // Nothing of the hours in between is played, so what has passed by then is said here.
  const guests = afternoon.guests.map((each) =>
    soberedUp(each, later, TOWN_CONFIG),
  )
  return { ...afternoon, step, guests }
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
