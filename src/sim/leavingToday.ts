import { isAsleep } from "./beds"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { replaced } from "./shared"
import type { GameState } from "./state"
import type { World } from "./world"

/**
 * What a game needs to try out an event about somebody who checks out: a guest who has a
 * room for themselves is up already, and is to go so many minutes after the event begins.
 * See `tryOut` in pickEvents.ts. No game of players uses it.
 */
export const withSomebodyLeaving =
  (minutesAfter: number) =>
  (_world: World, state: GameState, config: Config): GameState => {
    const { guests, troubles } = state
    const chosen = guests.find(
      (guest) =>
        isAsleep(guest) &&
        !guests.some((each) => each !== guest && each.room === guest.room),
    )
    if (!chosen) return state
    const { abed: _abed, alarm: _alarm, ...rest } = chosen
    void [_abed, _alarm]
    const now = Math.floor(timeOf(state, config))
    return {
      ...state,
      guests: replaced(guests, chosen, {
        ...{ ...rest, doing: "reading", checksOut: troubles.day },
        checkOutAt: Math.floor(troubles.due[0].at) + minutesAfter,
        tired: { ...chosen.tired, isFalling: false, at: now },
      }),
    }
  }
