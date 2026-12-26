import type { GameState } from "@/src/sim/state"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** It is heard from the lobby, for players to know that somebody is in there. */
const HEARS_BITES: Heard = { loud: 3, silent: 26, throughWalls: 0.5 }

/** How many steps there are from one bite to the next. */
const EVERY = 30

/** Whoever eats in the kitchen at night: see cheese.ts in src/sim. */
export const createMunchEars =
  ({ loudnessAt }: Listener, play: Play) =>
  (state: GameState) => {
    for (const { cheese, place } of state.guests) {
      if (cheese?.does !== "eats") continue
      if ((state.step - cheese.since) % EVERY !== 1) continue
      const loudness = loudnessAt(state, place, HEARS_BITES)
      if (loudness > 0) play("chomp", { loudness })
    }
  }
