import type * as shared from "@/src/shared/session/rules"
import type { GameState } from "@/src/sim/state"
import type { Game as GameOf } from "@/src/shared/session/localGame"

/** What to draw now of a game of the inn, */
export type GameFrame = shared.GameFrame<GameState>
/** and such a game, wherever its rules run. */
export type Game = GameOf<GameState>
