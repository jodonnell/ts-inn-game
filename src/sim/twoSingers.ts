import { bedOf, spotInBed } from "./beds"
import { dayOf, MINUTES_PER_DAY, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { isKeptByMouse } from "./mice"
import { offWork } from "./outings"
import { deal, numberIn } from "@/src/shared/sim/random"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import type { World } from "./world"

/*
 * On some later days two of the guests go out together in the evening, and stay out all
 * night. They come home the next morning, singing in turns, once players are up and most
 * others still sleep. How they sing, and who can stop them, is in duet.ts.
 */

/**
 * Whether somebody could go out now for all of the night. Who has a name has something else
 * on at night, see ostranders.ts, and who is to be surprised is needed downstairs.
 */
const canGo = (
  { mice, party }: GameState,
  guest: Guest,
  today: number,
): boolean =>
  guest.plan === "stay" &&
  guest.named === undefined &&
  party?.guest !== guest.id &&
  guest.checksOut > today &&
  !guest.abed &&
  !guest.wants &&
  !guest.bitten &&
  !isKeptByMouse(mice, guest)

/** The state from which on two may go, for a while: the event of a later day. */
export const awaitTwoToGo = (
  _: World,
  state: GameState,
  config: Config,
): GameState => ({
  ...state,
  singersGo:
    Math.floor(timeOf(state, config)) + config.troubles.twoSingers.within,
})

/**
 * The state once two of the guests have decided to go out together, if it is time for that:
 * as soon as there are two who can, if somebody else stays, whom they could wake. If that
 * takes too long, nobody goes.
 */
export const stepTwoSingers = (state: GameState, config: Config): GameState => {
  if (state.singersGo === undefined) return state
  const { singersGo, ...others } = state
  const { guests } = state
  const { back, apart } = config.troubles.twoSingers
  const now = Math.floor(timeOf(state, config))
  if (now >= singersGo) return others
  const today = dayOf(now, config)
  const able = guests.filter((guest) => canGo(state, guest, today))
  const isAnyLeft = guests.filter(isStayingOn).length > 2
  if (able.length < 2 || !isAnyLeft) return state
  const { dealt, random } = deal(able, 2, state.random)
  const [first, second] = dealt
  const comes = numberIn(back, random)
  const backAt = (today + 1) * MINUTES_PER_DAY + comes.value
  const goes = (guest: Guest, other: Guest, back: number): Guest => ({
    ...offWork(guest),
    ...{ decided: today, outing: { at: now, lasts: back - now } },
    duet: { with: other.id, back },
  })
  return {
    ...others,
    random: comes.random,
    guests: guests.map((guest) =>
      guest === first
        ? goes(guest, second, backAt)
        : guest === second
          ? goes(guest, first, backAt + apart)
          : guest,
    ),
  }
}

/**
 * An inn with somebody asleep in every room, who are all there to rest for a while yet: for
 * two to be able to go, and others to wake.
 */
export const withEveryRoomTaken = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const today = todayOf(state, config)
  const checksOut = today + 2
  const alarm = checksOut * MINUTES_PER_DAY + config.wakeToCheckOut.to
  // Nothing of what else they were here for: no work, and no party the night before
  const there = state.guests.map(
    ({ worksHere: _, hungover: __, ...guest }): Guest => {
      void [_, __]
      return { ...{ ...guest, checksOut, alarm }, purpose: "rest" }
    },
  )
  const others = Object.keys(world.guestRooms).flatMap((room, i): Guest[] => {
    const bed = bedOf(world, room)
    if (!bed || there.some((guest) => guest.room === room)) return []
    const like = there[i % there.length]
    const look = 1 + ((like.look + 2 * i) % (config.arrivals.looks - 1))
    const place = spotInBed(bed, 0)
    return [{ ...like, id: `sleeper-${room}-1`, look, room, place }]
  })
  return {
    ...state,
    guests: [...there, ...others],
    keys: {
      ...state.keys,
      ...Object.fromEntries(
        others.map(({ id, room }) => [room, { kind: "guest", id } as const]),
      ),
    },
  }
}
