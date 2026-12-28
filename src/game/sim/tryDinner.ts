import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { todayOf } from "@/src/sim/clock"
import type { World } from "@/src/sim/world"
import { packOf } from "@/src/outside/town/sim/packing"
import { afternoonInTown } from "./begin"
import { FIRST_DAY, TOWN_CONFIG } from "./config"
import { DINNER } from "./dinner"
import { cooksAt, setsOutAt } from "./places"
import { headsOf, withHad } from "./portions"
import type { WholeState } from "./state"
import { withHome } from "./tryResidents"

/*
 * Games to try out what there is for dinner in, in an inn with a kitchen and enough for any of them.
 * None of them is ever saved.
 */

type Options = Parameters<typeof afternoonInTown>[1]

const FOOD = 5
/** So many minutes before a feast is served. */
const BEFORE = 12

/** Everybody has had breakfast, and the chest has what a feast takes. */
const withEnough = (world: World, state: WholeState): WholeState => {
  const home = withHome(world, state, ["armorer", "baker"])
  const { teller: _, ...town } = home.town!
  void _
  const day = todayOf(state, TOWN_CONFIG)
  const stock = { ...town.stock, food: FOOD }
  const chest = packOf(["tins", "wine"])
  return {
    ...home,
    town: withHad({ ...town, stock, chest }, "food", 0, headsOf(home), day),
  }
}

const withAllAt = (
  state: WholeState,
  place: ReturnType<typeof cooksAt>,
): WholeState =>
  place === null
    ? state
    : { ...state, players: state.players.map((each) => ({ ...each, place })) }

/** At the stove, for one of the three to be picked. */
const atStove = (world: World, options: Options): WholeState =>
  withAllAt(
    withEnough(world, afternoonInTown(world, { ...options, hasKitchen: true })),
    cooksAt(world, TOWN_CONFIG),
  )

/** In the lobby, shortly before a feast. */
const beforeFeast = (world: World, options: Options): WholeState => {
  const evening = afternoonInTown(world, options, TOWN_CONFIG, {
    begins: FIRST_DAY * MINUTES_PER_DAY + DINNER.at - BEFORE,
    prepare: (morning) => morning,
  })
  const state = withEnough(world, evening)
  const day = todayOf(state, TOWN_CONFIG)
  return withAllAt(
    { ...state, town: { ...state.town!, tonight: { day, dish: "feast" } } },
    setsOutAt(world, TOWN_CONFIG),
  )
}

/** By what they are asked for in the address: see newGame.ts. */
export const DINNER_TRIALS = {
  "town-dinner": atStove,
  "town-feast": beforeFeast,
} as const satisfies Readonly<
  Record<string, (world: World, options: Options) => WholeState>
>
