import { isSearchChoice } from "@/src/outside/town/sim/searching"
import type { Rules } from "@/src/shared/session/rules"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { stateOf } from "@/src/game/sim/spotter/check"
import { FLYING } from "@/src/game/sim/spotter/input"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { foreseeDrone } from "./droneForesight"

export const spotterRules: Rules<SpotterState> = {
  ...{ begin: beginSpotter, tick: tickSpotter, stateOf, input: FLYING },
  askedOf: () => null,
  isChoice: isSearchChoice,
  // The other window is always that of who flies.
  foresee: foreseeDrone,
}
