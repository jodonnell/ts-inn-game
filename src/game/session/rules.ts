import { foreseeInn } from "@/src/session/foresight"
import { innRules } from "@/src/session/innRules"
import { foreseenFrame } from "@/src/outside/combat/session/foresight"
import type { Rules } from "@/src/shared/session/rules"
import { innWorld } from "@/src/sim/rooms"
import { stateOf } from "../sim/check"
import type { WholeState } from "../sim/state"
import { SKIP_OPENING } from "../sim/opening"
import { foresee, tick } from "../sim/tick"
import { isChestChoice } from "@/src/outside/town/sim/chest"
import { isSearchChoice } from "@/src/outside/town/sim/searching"
import { FIGHTING } from "@/src/outside/combat/sim/yard/input"

/** The inn with all that there can be outside, in one game. */
export const gameRules: Rules<WholeState> = {
  ...innRules,
  tick: (state, inputs) => tick(innWorld, state, inputs),
  stateOf: (data) => stateOf(data, innWorld),
  input: FIGHTING,
  isChoice: (choice) =>
    innRules.isChoice(choice) ||
    isSearchChoice(choice) ||
    isChestChoice(choice) ||
    choice === SKIP_OPENING,
  /** A whole fight is foreseen, and in the inn only where the player is. */
  foresee(first, playerId) {
    const inn = foreseeInn(innWorld, first, playerId, {
      ...{ tick: foresee, input: FIGHTING },
      isElsewhere: ({ yard }: WholeState) => yard !== undefined,
    })
    return {
      ...inn,
      seen(latest) {
        const { yard }: WholeState = inn.foreseen().current
        return yard ? { ...latest, yard } : inn.seen(latest)
      },
      frame(came, alpha) {
        const fight =
          came.current.yard &&
          foreseenFrame<WholeState>(inn.foreseen(), came, playerId, alpha)
        return fight || inn.frame(came, alpha)
      },
    }
  },
}

/** A fight and the town are only tried out, and are nobody's game to go on with. */
export const isTriedOut = ({ yard, town }: WholeState): boolean =>
  yard !== undefined || town !== undefined
