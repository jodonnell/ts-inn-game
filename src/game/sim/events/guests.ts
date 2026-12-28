import { chance } from "@/src/outside/combat/sim/yard/chance"
import type { Config } from "@/src/sim/config"
import { seatWith } from "@/src/sim/seats"
import type { Guest } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { sparedIn } from "../held"
import type { WholeState } from "../state"
import { upAndAbout, walked, withEvents, withGuest } from "./now"

/* Whom of the guests an event has do something, and how they get back to what they were at. */

/** All who are in their rooms, whom an event may pick, and those who sit in the lobby too if so. */
export const freeGuests = (
  state: WholeState,
  withSitting = false,
): readonly Guest[] => {
  const spared = sparedIn(state.town!)
  return state.guests.filter(
    ({ id, room, plan }) =>
      room !== null &&
      (plan === "stay" || (withSitting && plan === "sit")) &&
      !spared.includes(id),
  )
}

/** One of these by chance, if there are any. */
export const oneOf = <T>(
  { town, step }: Pick<WholeState, "town" | "step">,
  what: string,
  all: readonly T[],
): T | undefined => all[chance(town!.seed, what, step, Math.max(1, all.length))]

/** Somebody on their feet for it, and out of bed or their seat if they were in it. */
export const calledUp = (world: World, guest: Guest): Guest => ({
  ...upAndAbout(guest),
  place: guest.abed
    ? world.guestRooms[guest.room!].guestDestination
    : (guest.plan === "sit" && seatWith(world, guest.seat)?.beside) ||
      guest.place,
})

/** The state with all of these minding what went on. It counts once for each. */
export const minding = (
  state: WholeState,
  minds: (guest: Guest) => boolean,
): WholeState => ({
  ...state,
  guests: state.guests.map((each) =>
    minds(each) ? { ...each, unsettled: true } : each,
  ),
})

/** The state with these on their way back to their rooms, which holds them until they are there. */
export const sentBack = (
  state: WholeState,
  who: readonly string[],
): WholeState => {
  const { homeward = [] } = state.town?.events ?? {}
  const more = who.filter((id) => !homeward.includes(id))
  return more.length === 0
    ? state
    : withEvents(state, { homeward: [...homeward, ...more] })
}

/** A step of all who are on their way back, or many at once while everybody sleeps. */
export const stepHomeward = (
  world: World,
  state: WholeState,
  many: number,
  config: Config,
): WholeState => {
  const { homeward } = state.town?.events ?? {}
  if (!homeward) return state
  let now = state
  const left = homeward.filter((id) => {
    const guest = now.guests.find((each) => each.id === id)
    if (!guest || guest.room === null) return false
    const goal = world.guestRooms[guest.room].guestDestination
    if (many > 1) {
      const { through: _, ...rest } = guest
      void _
      now = withGuest(now, { ...rest, place: goal })
      return false
    }
    const { who, doors, isThere } = walked(world, now, guest, goal, config)
    now = { ...withGuest(now, who), doors }
    return !isThere
  })
  return withEvents(now, { homeward: left.length > 0 ? left : undefined })
}
