import {
  isDoneIn,
  puttingDown,
  walkOn,
  workOn,
  type AtWork,
  type Hand,
} from "./atWork"
import type { Config } from "./config"
import { nextRoom, taskOf } from "./housework"
import { carriedBy } from "./litter"
import type { GameState, Guest } from "./state"
import { findRoom, type World } from "./world"

/*
 * A guest who makes up rooms, by the same rules as Sally does: see housework.ts. Whoever has
 * them do so says when. Until then, and after it, they are a guest as any other.
 */

/** They mean well, and are no quicker than that. */
const SLOWNESS = 2
const TAP_STEPS = 16

const handOf = (id: string, config: Config): Hand<AtWork> => ({
  who: { id, slowness: SLOWNESS, tapSteps: TAP_STEPS },
  speed: config.guestSpeed,
  put: (state, { place, through, room, busy }) => ({
    ...state,
    guests: state.guests.map((guest) => {
      if (guest.id !== id) return guest
      const { through: _, works: __, ...rest } = guest
      void [_, __]
      return {
        ...{ ...rest, place, ...(through && { through }) },
        works: { ...(room && { room }), ...(busy && { busy }) },
      }
    }),
  }),
})

/** What such a guest is at now, for it to be seen. */
export const taskOfGuest = (
  world: World,
  state: GameState,
  { id, works }: Guest,
  config: Config,
) =>
  works?.busy &&
  taskOf(world, state, works.room, handOf(id, config).who, config)

/** Up and ready to begin, wherever they are. */
export const beginningWork = (guest: Guest): Guest => {
  const { busyUntil: _, seat: __, says: ___, ...rest } = guest
  void [_, __, ___]
  return { ...rest, plan: "goUp", doing: "toBed", works: {} }
}

/** The state after a step of such a guest at work. With nothing to do they wait in their own room. */
export const stepGuestAtWork = (
  world: World,
  state: GameState,
  guest: Guest,
  mayBegin: boolean,
  config: Config,
): GameState => {
  const { id, place, through, works = {} } = guest
  const hand = handOf(id, config)
  const { who } = hand
  const hasNothing = carriedBy(state, id) === undefined
  const { room: at, ...rest } = { ...works, place, ...(through && { through }) }
  const begun =
    at !== undefined && !isDoneIn(world, state, at, who, config)
      ? at
      : undefined
  const room =
    begun ??
    (hasNothing && mayBegin ? nextRoom(world, state, who, config) : undefined)
  const here: AtWork = { ...rest, ...(room !== undefined && { room }) }
  if (hasNothing && room === undefined && !mayBegin && !through) {
    const { works: _, doing: __, ...rest } = guest
    void [_, __]
    const isUp = findRoom(world, place) === guest.room
    const done: Guest = isUp
      ? { ...rest, plan: "stay" }
      : { ...rest, doing: "toBed" }
    const guests = state.guests.map((each) => (each === guest ? done : each))
    return { ...state, guests }
  }
  const task =
    hasNothing && room === undefined && !mayBegin
      ? undefined
      : taskOf(world, state, room, who, config)
  if (task) return workOn(world, state, hand, here, task, config)
  if (!hasNothing && !through)
    return puttingDown(world, state, hand, here, config)
  const home = world.guestRooms[guest.room!].guestDestination
  return walkOn(world, state, hand, here, home, config)
}
