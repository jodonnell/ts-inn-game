import { newcomer } from "./arrivals"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { isClosed } from "./openRooms"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * How Percy Vale comes to the inn, on some later day: see named.ts for guests with a name,
 * and trevor.ts for his mouse, who gets out once he has a room.
 */

const isThere = ({ guests }: GameState): boolean =>
  guests.some(({ named }) => named === "percy")

/**
 * He is the next who comes in that day. Nothing changes while he is there already, nor once
 * his mouse has been out, as he has had his scene then.
 */
export const awaitPercy = (_: World, state: GameState): GameState =>
  isThere(state) || state.trevor !== undefined
    ? state
    : { ...state, expects: "percy" }

/** He is up in a free room as if he had just been given its key, to try it out. */
export const settlePercy = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  // One that the storm hasn't closed, or not any more
  const free = Object.entries(world.guestRooms).findLast(
    ([room, { closesOn, mouse }]) =>
      (closesOn === undefined || Object.hasOwn(state.stormHit, room)) &&
      !isClosed(world, state, room) &&
      !mouse &&
      state.keys[room] === "rack",
  )
  if (!free) return state
  const [room, { guestDestination: place }] = free
  const { guest, random } = newcomer(
    place,
    { ...state, expects: "percy" },
    config,
  )
  const { mudLeft: _, hallMud: __, ...dry } = guest
  void [_, __]
  const percy: Guest = {
    ...{ ...dry, wet: false, waited: 0 },
    ...{ plan: "stay", doing: "toBed", room },
    // Awake, whatever time it is
    tired: { ...dry.tired, level: 0, at: Math.floor(timeOf(state, config)) },
  }
  const { bathroom } = world.guestRooms[room]
  const made = [room, ...(bathroom ? [bathroom] : [])]
    .flatMap((each) => world.rooms[each].fixtures)
    .filter(({ type }) => type === "bed")
    .map(({ id }) => [id, { done: true, work: 0 }] as const)
  return {
    ...{ ...state, random, guests: [...state.guests, percy] },
    fixtures: { ...state.fixtures, ...Object.fromEntries(made) },
    arrivals: { ...state.arrivals, came: state.arrivals.came + 1 },
    keys: { ...state.keys, [room]: { kind: "guest", id: percy.id } },
  }
}
