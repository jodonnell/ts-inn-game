import type { Config } from "./config"
import type { Inputs } from "./input"
import type { GameState } from "./state"
import type { World } from "./world"

type Tick = (
  world: World,
  state: GameState,
  inputs: Inputs,
  config?: Config,
) => GameState

/**
 * Runs one step of the game. It returns a new state, sharing what didn't
 * change, and never writes to anything it is given.
 */
export const tick: Tick = (_world, state) => ({
  ...state,
  step: state.step + 1,
})
