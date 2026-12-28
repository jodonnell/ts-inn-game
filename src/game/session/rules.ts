import { foreseeInn } from "@/src/session/foresight"
import { innRules } from "@/src/session/innRules"
import { foreseenFrame } from "@/src/outside/combat/session/foresight"
import type { Rules } from "@/src/shared/session/rules"
import { innWorld } from "@/src/sim/rooms"
import { isBenchChoice } from "../sim/bench"
import { askedOf } from "@/src/sim/report"
import { worldOf } from "@/src/sim/wings"
import { configOf } from "../sim/config"
import { stateOf } from "../sim/check"
import type { WholeState } from "../sim/state"
import { elsewhereOf, isOut } from "../sim/people"
import { isNight } from "@/src/sim/bedtime"
import { SKIP_OPENING } from "../sim/opening"
import { isStoveChoice } from "../sim/stove"
import { foresee, tick } from "../sim/tick"
import { isChestChoice } from "@/src/outside/town/sim/chest"
import { isSearchChoice } from "@/src/outside/town/sim/searching"
import { FIGHTING } from "@/src/outside/combat/sim/yard/input"

/** The inn with all that there can be outside, in one game. */
export const gameRules: Rules<WholeState> = {
  ...innRules,
  tick: (state, inputs) => tick(innWorld, state, inputs),
  askedOf: (state, playerId) =>
    askedOf(worldOf(innWorld, state), state, playerId, configOf(state)),
  stateOf: (data) => stateOf(data, innWorld),
  input: FIGHTING,
  isChoice: (choice) =>
    innRules.isChoice(choice) ||
    isSearchChoice(choice) ||
    isChestChoice(choice) ||
    isBenchChoice(choice) ||
    isStoveChoice(choice) ||
    choice === SKIP_OPENING,
  /**
   * A whole fight is foreseen for who is in it, and in the inn only where the player is. That
   * somebody goes out or comes in is foreseen too.
   */
  foresee(first, playerId) {
    const inn = foreseeInn(innWorld, first, playerId, {
      tick: (world, state: WholeState, inputs) =>
        foresee(world, state, inputs, playerId),
      input: FIGHTING,
      isElsewhere: (state: WholeState) => isOut(state, playerId),
      isNight: (state: WholeState) =>
        isNight({ ...state, ...elsewhereOf(state) }),
    })
    return {
      ...inn,
      seen(latest) {
        const now: WholeState = inn.foreseen().current
        if (!isOut(now, playerId)) return inn.seen(latest)
        const { yard, town } = now
        const { night, people } = town ?? {}
        return {
          ...{ ...latest, yard },
          ...(latest.town && {
            town: { ...latest.town, night, people: people! },
          }),
        }
      },
      frame(came, alpha) {
        const foreseen: Readonly<{
          previous: WholeState
          current: WholeState
        }> = inn.foreseen()
        const { previous, current } = foreseen
        const fight =
          isOut(previous, playerId) &&
          isOut(current, playerId) &&
          foreseenFrame(foreseen, came, playerId, alpha)
        return fight || inn.frame(came, alpha)
      },
    }
  },
}
