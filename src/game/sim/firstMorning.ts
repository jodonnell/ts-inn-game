import { bedOf } from "@/src/sim/beds"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { createGame, type GameOptions } from "@/src/sim/createGame"
import { gameFrom } from "@/src/sim/laterDay"
import type { GameState } from "@/src/sim/state"
import { firstWeather } from "@/src/shared/sim/weather"
import type { World } from "@/src/sim/world"
import { LOOT } from "@/src/outside/town/sim/gives"
import { TOWN_CONFIG } from "./config"
import { TANK } from "./generator"
import { allAtInn } from "./people"
import { withWorkToDo } from "./projects"
import { headsOf } from "./portions"
import type { Town, WholeState } from "./state"

/*
 * The first morning of a game with a town: what the opening leads to (see opening.ts), and
 * where whoever skips it begins. The inn has light, some food and water, and one guest, who
 * checks out that day. Its kitchen and the rooms that are boarded up are still to be built. It is dry, and so was the night before.
 */

/** The day. It is the first of the game, and begins with its first step. */
export const OPENS_ON = 0

/**
 * How often the steps have begun at 0 again by then: as they went out in the opening, as they came
 * home, and now. It is the same for who has skipped that, and so is further than any of it.
 */
const BEGUN_ANEW = 3

/** For how many days there is food and water, with that day. */
const LASTS = 2

/** With only the one guest who leaves on that day, and all other keys on their hooks. */
const withOneGuest = (
  world: World,
  morning: GameState,
  { closedRooms }: GameState,
): GameState => {
  const guest = morning.guests.find(
    ({ checksOut, room }) =>
      checksOut === OPENS_ON && room !== null && bedOf(world, room),
  )
  return {
    ...morning,
    // As in any new game
    closedRooms,
    guests: guest ? [guest] : [],
    keys: Object.fromEntries(
      Object.entries(morning.keys).map(([room, holder]) => [
        room,
        room === guest?.room ? holder : "rack",
      ]),
    ),
  }
}

export const firstMorning = (
  world: World,
  options: GameOptions,
): WholeState => {
  const wakeAt = OPENS_ON * MINUTES_PER_DAY + TOWN_CONFIG.bedtime.wakeAt
  const state = gameFrom(
    ...([world, options, wakeAt] as const),
    (morning) => withOneGuest(world, morning, createGame(world, options)),
    TOWN_CONFIG,
  )
  const heads = headsOf(state)
  const town: Town = {
    ...{ seed: options.seed >>> 0, nights: 0 },
    people: allAtInn(options.players),
    stock: {
      ...(Object.fromEntries(LOOT.map((each) => [each, 0])) as Town["stock"]),
      ...{ food: LASTS, water: LASTS },
    },
    // Whoever is there has had theirs of that day already.
    supplied: { day: OPENS_ON, food: heads, water: heads },
    tank: TANK.small,
    ...{ chest: [], packs: {}, owns: [], meals: {} },
    ...{ had: [], bags: [], heard: [] },
    ...{ residents: {}, carries: [], talks: {}, rests: [] },
    unseen: true,
  }
  const leaver = state.guests[0]?.id
  return {
    ...withWorkToDo(world, state, false),
    begunAnew: BEGUN_ANEW,
    town: { ...town, ...(leaver && { leaver }) },
    weather: firstWeather(town.seed, OPENS_ON, []),
  }
}
