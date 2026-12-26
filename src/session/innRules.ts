import type { Rules } from "@/src/shared/session/rules"
import { stateOf } from "@/src/sim/check"
import { DIALOGUE } from "@/src/sim/dialogue"
import { PLAIN_INPUT } from "@/src/shared/sim/input"
import { askedOf, isPageChoice } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { secondDay } from "@/src/sim/secondDay"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { worldOf } from "@/src/sim/wings"
import { foreseeInn } from "./foresight"

/** The inn, for the loop that runs it, and for whoever sends it to another window. */
export const innRules: Rules<GameState> = {
  begin: ({ on, ...game }) =>
    on === 1 ? secondDay(innWorld, game) : createGame(innWorld, game),
  tick: (state, inputs) => tick(innWorld, state, inputs),
  askedOf: (state, playerId) =>
    askedOf(worldOf(innWorld, state), state, playerId),
  stateOf: (data) => stateOf(data, innWorld),
  input: PLAIN_INPUT,
  // An answer to a guest, "I'll be right with you", or what closes a page
  isChoice: (choice) =>
    isPageChoice(innWorld, choice) ||
    choice === "rightWithYou" ||
    Object.values(DIALOGUE).some(({ choices }) =>
      choices.some(({ id }) => id === choice),
    ),
  foresee: (first, playerId) => foreseeInn(innWorld, first, playerId),
}
