import { CONFIG, type Config } from "./config"
import { goThrough } from "./doors"
import { inputOf, type Inputs, type PlayerInput } from "./input"
import { interactionsOf } from "./interaction"
import type { GameState, Player } from "./state"
import { walk } from "./walking"
import type { World } from "./world"

type Tick = (
  world: World,
  state: GameState,
  inputs: Inputs,
  config?: Config,
) => GameState

/** The list with each item changed, or the same list if no item did. */
const mapShared = <T>(list: readonly T[], change: (item: T) => T) => {
  const next = list.map(change)
  return next.every((item, index) => item === list[index]) ? list : next
}

/** The player after walking, and then acting from where that took them. */
const stepPlayer = (
  world: World,
  state: GameState,
  player: Player,
  input: PlayerInput,
  config: Config,
): Player => {
  const walked = walk(world, player, input, config)
  if (!input.interactPressed) return walked
  const { tap } = interactionsOf(world, state, walked, config)
  return tap ? goThrough(world, walked, tap.door) : walked
}

/**
 * Runs one step of the game. It returns a new state, sharing what didn't
 * change, and never writes to anything it is given.
 */
export const tick: Tick = (world, state, inputs, config = CONFIG) => ({
  ...state,
  step: state.step + 1,
  players: mapShared(state.players, (player) =>
    stepPlayer(world, state, player, inputOf(inputs, player.id), config),
  ),
})
