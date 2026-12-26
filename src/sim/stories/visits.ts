import { newcomer, withLuggageOf } from "../arrivals"
import { todayOf } from "../clock"
import type { Config, NamedId } from "../config"
import type { GameState, Guest } from "../state"
import type { World } from "../world"

/*
 * Guests who come for a story. They do besides those who are drawn for a day, one fewer of
 * whom comes for each, and whether or not the sign out front says that there are rooms.
 */

/** The guest who has come in by a name, if they are there. */
export const guestCalled = (
  { guests }: Pick<GameState, "guests">,
  who: NamedId,
): Guest | undefined => guests.find(({ named }) => named === who)

/** The state in which a guest goes by another name from now on, by what they know. */
export const renamed = (
  state: GameState,
  who: NamedId,
  change: Partial<Guest>,
): GameState => ({
  ...state,
  guests: state.guests.map((guest) =>
    guest.named === who ? { ...guest, ...change } : guest,
  ),
})

/** The state with one of them at the end of the street, on their way in. */
export const comeIn = (
  world: World,
  state: GameState,
  who: NamedId,
  config: Config,
  about: Partial<Guest> = {},
): GameState => {
  if (!world.wayOut || guestCalled(state, who)) return state
  const { arrivals, troubles, step } = state
  const day = todayOf(state, config)
  // By the rules of who has a name, as the next one to come in
  const { guest: comes, random } = newcomer(
    world.wayOut,
    {
      ...{ ...state, step: step - 1 },
      troubles: { ...troubles, day, named: [who] },
    },
    config,
  )
  const guest: Guest = { ...comes, ...about }
  const isOnce = config.named[who].once
  return {
    ...{ ...state, random, guests: [...state.guests, guest] },
    luggage: withLuggageOf(world, state, guest, config),
    arrivals: {
      ...arrivals,
      came: arrivals.came + 1,
      due: arrivals.due.slice(0, -1),
      ...(isOnce && { met: [...new Set([...(arrivals.met ?? []), who])] }),
    },
  }
}
