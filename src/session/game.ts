import type { GameState } from "@/src/sim/state"
import type { Game as GameOf } from "@/src/shared/session/localGame"

/** and such a game, wherever its rules run. */
export type Game = GameOf<GameState>
