import { newcomer } from "./arrivals"
import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG } from "./config"
import { createGame, type GameState, type Guest } from "./state"
import type { World } from "./world"

/*
 * Games that begin just before something that comes by chance on a later day, to try it
 * out: in tests, and in a browser with `npm run dev` and `?try=trevor`.
 */

/** Noon on the first day on which anything can go wrong by chance, in a tidy, empty inn. */
const quietNoon = (world: World, players: readonly string[]): GameState => {
  const day = CONFIG.troubles.fromDay
  const noon = day * MINUTES_PER_DAY + 12 * 60
  const game = createGame(world, { seed: 1, players })
  const beds = Object.values(world.rooms)
    .flatMap(({ fixtures }) => fixtures)
    .filter(({ type }) => type === "bed")
  const made = beds.map(({ id }) => [id, { done: true, work: 0 }])
  return {
    ...game,
    step: stepsIn(noon - CONFIG.startMinute, CONFIG),
    ...{ guests: [], mud: [], goose: "gone" },
    fixtures: { ...game.fixtures, ...Object.fromEntries(made) },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    fire: { fed: noon, work: 0 },
    // All of these are as drawn for the day, and there is nothing to come on it.
    arrivals: { day, came: 0, due: [] },
    troubles: { ...game.troubles, day },
    phone: { ...game.phone, day },
  }
}

/** Percy Vale has settled in, and his mouse gets out before long: see trevor.ts. */
const trevorsDay = (world: World, players: readonly string[]): GameState => {
  const state = quietNoon(world, players)
  // One that the storm hasn't closed
  const [room, { guestDestination: place }] = Object.entries(
    world.guestRooms,
  ).findLast(([, { closesOn, mouse }]) => closesOn === undefined && !mouse)!
  const troubles = { ...state.troubles, named: "percy" as const }
  const { guest, random } = newcomer(place, { ...state, troubles }, CONFIG)
  const { mudLeft: _, hallMud: __, ...dry } = guest
  void [_, __]
  const percy: Guest = {
    ...{ ...dry, wet: false, waited: 0 },
    ...{ plan: "stay", doing: "toBed", room },
  }
  return {
    ...{ ...state, random, guests: [percy] },
    arrivals: { ...state.arrivals, came: 1 },
    keys: { ...state.keys, [room]: { kind: "guest", id: percy.id } },
  }
}

const TRY_OUTS = { trevor: trevorsDay }
export type TryOutId = keyof typeof TRY_OUTS

export const isTryOut = (id: string | null): id is TryOutId =>
  id !== null && Object.hasOwn(TRY_OUTS, id)

/** The game just before this happens, for these players. */
export const tryOut = (
  world: World,
  id: TryOutId,
  players: readonly string[],
): GameState => TRY_OUTS[id](world, players)
