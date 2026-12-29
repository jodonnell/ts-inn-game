import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { goOutThere } from "@/src/game/sim/spotter/trip"

/** A round in which the walker has just gone out for the first time. */
export const beginOut = (seed = 5, players: readonly string[] = ["p1", "p2"]) =>
  goOutThere(beginSpotter({ seed, players }), players[0])
