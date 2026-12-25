import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { isKeptByMouse } from "./mice"
import { offWork } from "./outings"
import { deal, numberIn } from "./random"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import type { World } from "./world"

/*
 * On some later days two of the guests go out together in the evening, and stay out all
 * night. They come home the next morning, singing in turns, once players are up and most
 * others still sleep. How they sing, and who can stop them, is in duet.ts.
 */

/** Whether somebody could go out now for all of the night. */
const canGo = ({ mice }: GameState, guest: Guest, today: number): boolean =>
  guest.plan === "stay" &&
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
  const { singersGo, ...others } = state
  if (singersGo === undefined) return state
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
