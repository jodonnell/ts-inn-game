import { FIGHTING } from "@/src/outside/combat/sim/yard/input"
import { isSearchChoice } from "@/src/outside/town/sim/searching"
import type { Rules } from "@/src/shared/session/rules"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { stateOf } from "@/src/game/sim/spotter/check"
import { PHONES } from "@/src/game/sim/spotter/layouts"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"

export const spotterRules: Rules<SpotterState> = {
  ...{ begin: beginSpotter, tick: tickSpotter, stateOf, input: FIGHTING },
  askedOf: () => null,
  isChoice: (choice) =>
    isSearchChoice(choice) || PHONES.some((id) => choice === `ring:${id}`),
  // Who watches does nothing that would have to be seen at once.
  foresee: () => ({
    ...{ step() {}, receive() {} },
    ...{ seen: (latest) => latest, frame: (came) => came },
  }),
}
