import { junkOf } from "@/src/sim/junk"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"

/** All junk in the cellar broken up, which gives more wood and metal than repairs take. */
export const DUG: GameState["junk"] = Object.fromEntries(
  [...junkOf(innWorld).keys()].map((id) => [id, "gone"]),
)
