import { isSearchChoice } from "@/src/outside/town/sim/searching"
import type { Rules } from "@/src/shared/session/rules"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { stateOf } from "@/src/game/sim/spotter/check"
import { FLYING } from "@/src/game/sim/spotter/input"
import { isCode } from "@/src/game/sim/spotter/lock"
import { THROWS } from "@/src/game/sim/spotter/smoke"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { isAnswer } from "@/src/game/sim/refuge/talk"
import { foreseeRound } from "./walkForesight"

export const spotterRules: Rules<SpotterState> = {
  ...{ begin: beginSpotter, tick: tickSpotter, stateOf, input: FLYING },
  askedOf: () => null,
  isChoice: (choice) =>
    isSearchChoice(choice) ||
    isAnswer(choice) ||
    isCode(choice) ||
    choice === THROWS,
  foresee: foreseeRound,
}
