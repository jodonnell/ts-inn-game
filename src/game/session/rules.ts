import { foreseeInn } from "@/src/session/foresight"
import { innRules } from "@/src/session/innRules"
import { foreseenFrame } from "@/src/session/yard/foresight"
import type { Rules } from "@/src/session/rules"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isSearchChoice } from "@/src/sim/town/searching"
import { FIGHTING } from "@/src/sim/yard/input"

/** The inn with all that there can be outside, in one game. */
export const gameRules: Rules<GameState> = {
  ...innRules,
  input: FIGHTING,
  isChoice: (choice) => innRules.isChoice(choice) || isSearchChoice(choice),
  /** A whole fight is foreseen, and in the inn only where the player is. */
  foresee(first, playerId) {
    const inn = foreseeInn(innWorld, first, playerId, {
      ...{ tick, input: FIGHTING },
      isElsewhere: ({ yard }) => yard !== undefined,
    })
    return {
      ...inn,
      seen(latest) {
        const { yard } = inn.foreseen().current
        return yard ? { ...latest, yard } : inn.seen(latest)
      },
      frame(came, alpha) {
        const fight =
          came.current.yard &&
          foreseenFrame(inn.foreseen(), came, playerId, alpha)
        return fight || inn.frame(came, alpha)
      },
    }
  },
}

/** A fight and the town are only tried out, and are nobody's game to go on with. */
export const isTriedOut = ({ yard, town }: GameState): boolean =>
  yard !== undefined || town !== undefined
