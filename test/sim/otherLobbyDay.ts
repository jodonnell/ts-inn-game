import { stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import type { Inputs } from "@/src/shared/sim/input"
import type { GameState, OtherLobby } from "@/src/sim/state"
import { isAsked } from "@/src/sim/talking"
import type { Place } from "@/src/sim/world"
import { beforeShoe, BY_PHONE, isRinging, playUntil, step } from "./shoeDay"
import { playerOf, PRESS } from "./states"

/*
 * A quiet later day, on which somebody waits in the lobby for somebody who is in another one.
 */

/** Somebody has come in to wait just now, with these players, and what else is known. */
export const waitingInLobby = (
  otherLobby: Partial<OtherLobby> = {},
  players: Readonly<Record<string, Place>> = { ann: BY_PHONE },
): GameState => {
  const day = beforeShoe(players)
  return {
    ...day,
    troubles: { ...day.troubles, seen: ["other-lobby"], due: [] },
    otherLobby: {
      ...{ inn: "mill", looks: [1, 2], since: day.step },
      // Not for hours, unless it says so
      ...(otherLobby.found === undefined && {
        ringsAt: Math.floor(timeOf(day, CONFIG)) + 180,
      }),
      ...otherLobby,
    },
  }
}

/** The step after an answer to what a player is asked, which is waited for. */
export const answered = (
  start: GameState,
  choice: ChoiceId,
  id = "ann",
): GameState => {
  const asked = playUntil(start, (state) => {
    const { talk } = playerOf(state, id)
    return talk !== undefined && isAsked(talk, state.step, CONFIG)
  })
  const inputs: Inputs = { [id]: { ...PRESS, choice } } as unknown as Inputs
  return step(asked, inputs)
}

/** Whoever is in the other lobby has just been put on the phone. */
export const onLine = (otherLobby: Partial<OtherLobby> = {}): GameState =>
  step(playUntil(waitingInLobby({ ringsAt: 0, ...otherLobby }), isRinging), {
    ann: PRESS,
  })

export const minutes = (count: number) => stepsIn(count, CONFIG)
