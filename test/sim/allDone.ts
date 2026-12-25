import { CONFIG } from "@/src/sim/config"
import { freshPot } from "@/src/sim/pot"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"

/** The same beds, all made, and the coffee machine with coffee just made in it. */
export const allDone = (
  fixtures: GameState["fixtures"],
): GameState["fixtures"] =>
  Object.fromEntries(
    Object.keys(fixtures).map((id) => [
      id,
      id === innWorld.coffee!.machine
        ? freshPot({ innOwns: [] }, CONFIG)
        : { done: true, work: 0 },
    ]),
  )
