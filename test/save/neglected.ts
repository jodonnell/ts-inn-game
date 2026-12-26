import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { setOff } from "@/src/sim/talking"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"

/*
 * A game in which everybody gets a room, but nobody cleans anything: the longest
 * there is to save.
 */

/** With whoever waits for a room on the way to one of these that is free, as it is, with its key. */
export const withRoomsLet = (
  state: GameState,
  rooms: readonly string[] = Object.keys(world.guestRooms),
): GameState => {
  const guest = state.guests.find(
    // A plumber is after no room.
    ({ plan, plumber }) => plan === "wait" && !plumber,
  )
  const room = rooms.find(
    (each) =>
      // Nobody gets one that the storm got into.
      !state.closedRooms.includes(each) &&
      !state.guests.some(({ room, plan }) => room === each && plan !== "leave"),
  )
  if (!guest || room === undefined) return state
  const { answer: _, kept: __, ...waited } = guest
  void [_, __]
  const goes: Guest = {
    ...setOff(waited),
    room,
    waited: 0,
  }
  return {
    ...state,
    keys: { ...state.keys, [room]: { kind: "guest", id: guest.id } },
    // Its key hangs on no hook any more: see wrongHook.ts.
    ...(state.wrongHook?.key === room && { wrongHook: null }),
    guests: state.guests.map((each) => (each === guest ? goes : each)),
  }
}

const LONGEST_KEPT = stepsIn(CONFIG.keptWaitingMinutes, CONFIG) - 1

/** Those at the desk never have quite enough, so that the inn stays full. */
const withAllKept = (state: GameState): GameState => ({
  ...state,
  guests: state.guests.map((guest) =>
    guest.kept === undefined
      ? guest
      : { ...guest, kept: Math.min(guest.kept, LONGEST_KEPT - 1) },
  ),
})

/** Every state of it, one after another, with this else as it begins. */
export function* neglectedGame(
  seed: number,
  change: Partial<GameState> = {},
): Generator<GameState> {
  const game = createGame(world, { seed, players: ["p1", "p2"] })
  let state: GameState = { ...game, ...change }
  for (;;) {
    yield state
    state = withAllKept(withRoomsLet(tick(world, state, {})))
  }
}
