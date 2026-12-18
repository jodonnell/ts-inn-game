import type { GameState } from "@/src/sim/state"

/** What to draw: some of the way from one state of the game to the next. */
export type Frame = Readonly<{
  previous: GameState
  current: GameState
  /** How far it is from `previous` to `current`, from 0 to 1. */
  alpha: number
}>
