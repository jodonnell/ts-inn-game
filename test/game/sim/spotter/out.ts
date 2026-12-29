import { beginSpotter } from "@/src/game/sim/spotter/begin"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { goOutThere } from "@/src/game/sim/spotter/trip"

/** With the diner's door open again, as if the pilot had given the code. */
export const opened = (state: SpotterState): SpotterState => ({
  ...state,
  hunt: { ...state.hunt, lock: { ...state.hunt.lock!, isOpen: true } },
})

/** A round in which the walker has just gone out for the first time. */
export const beginOut = (seed = 5, players: readonly string[] = ["p1", "p2"]) =>
  goOutThere(beginSpotter({ seed, players }), players[0])
