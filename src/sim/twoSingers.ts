import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { isOutWithOther } from "./duet"
import { isKeptByMouse } from "./mice"
import { offWork } from "./outings"
import { deal, numberIn } from "./random"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"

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

/**
 * The state once two of the guests have decided to go out together: from this time on, for
 * a while, as soon as there are two who can, if somebody else stays, whom they could wake.
 */
export const sendTwoOut = (
  state: GameState,
  singersAt: number,
  config: Config,
): GameState => {
  const { guests, troubles } = state
  const { back, apart, within } = config.troubles.twoSingers
  const now = Math.floor(timeOf(state, config))
  if (now < singersAt || now >= singersAt + within) return state
  if (guests.some((guest) => isOutWithOther(guest, now))) return state
  const today = dayOf(now, config)
  const able = guests.filter((guest) => canGo(state, guest, today))
  const isAnyLeft = guests.filter(isStayingOn).length > 2
  if (able.length < 2 || !isAnyLeft) return state
  const { dealt, random } = deal(able, 2, troubles.random)
  const [first, second] = dealt
  const comes = numberIn(back, random)
  const backAt = (today + 1) * MINUTES_PER_DAY + comes.value
  const goes = (guest: Guest, other: Guest, back: number): Guest => ({
    ...offWork(guest),
    ...{ decided: today, outing: { at: now, lasts: back - now } },
    duet: { with: other.id, back },
  })
  return {
    ...state,
    troubles: { ...troubles, random: comes.random },
    guests: guests.map((guest) =>
      guest === first
        ? goes(guest, second, backAt)
        : guest === second
          ? goes(guest, first, backAt + apart)
          : guest,
    ),
  }
}
