import type { GameState } from "@/src/sim/state"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** It is heard from the lobby, for players to know that somebody is about. */
const HEARS_KNOCKS: Heard = { loud: 5, silent: 40, throughWalls: 0.5 }

/** Whoever looks for his wife, as he knocks at a door: see bob.ts in src/sim. */
export const createKnockEars =
  ({ loudnessAt }: Listener, play: Play) =>
  ({ strayBob: was }: GameState, state: GameState) => {
    const { strayBob: bob } = state
    if (bob?.does !== "knocks" || was?.does === "knocks") return
    const loudness = loudnessAt(state, bob.place, HEARS_KNOCKS)
    if (loudness > 0) play("knock", { loudness })
  }
