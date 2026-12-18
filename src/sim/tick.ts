import { CONFIG, type Config } from "./config"
import { goThrough } from "./doors"
import { inputOf, type Inputs, type PlayerInput } from "./input"
import { interactionsOf } from "./interaction"
import { stepJobs } from "./jobs"
import { stepPress } from "./press"
import { shared } from "./shared"
import type { GameState, Player } from "./state"
import { walk } from "./walking"
import type { World } from "./world"

type Tick = (
  world: World,
  state: GameState,
  inputs: Inputs,
  config?: Config,
) => GameState

/** The same player if that is already so. Nothing is kept for no press. */
const withWorkIn = (player: Player, workIn: number | undefined): Player => {
  const { workIn: before, ...idle } = player
  if (before === workIn) return player
  return workIn === undefined ? idle : { ...idle, workIn }
}

/** A player after a step, and the id of the job they worked on in it. */
type Stepped = Readonly<{ player: Player; worked: string | null }>

/** Walks, and then acts from where that took the player. */
const stepPlayer = (
  world: World,
  state: GameState,
  player: Player,
  input: PlayerInput,
  config: Config,
): Stepped => {
  const walked = walk(world, player, input, config)
  const { workIn } = walked
  if (!input.interactPressed && workIn === undefined) {
    return { player: walked, worked: null }
  }
  const can = interactionsOf(world, state, walked, config)
  const press = stepPress(workIn, input, can, config)
  const pressed = withWorkIn(walked, press.workIn)
  return {
    player:
      press.action === "tap" && can.tap
        ? goThrough(world, pressed, can.tap.door)
        : pressed,
    worked: press.action === "work" && can.hold ? can.hold.id : null,
  }
}

/**
 * Runs one step of the game. It returns a new state, sharing what didn't
 * change, and never writes to anything it is given.
 *
 * Everyone acts on the state as the step began, so their order doesn't matter.
 */
export const tick: Tick = (world, state, inputs, config = CONFIG) => {
  const stepped = state.players.map((player) =>
    stepPlayer(world, state, player, inputOf(inputs, player.id), config),
  )
  const worked = stepped.flatMap(({ worked }) => worked ?? [])
  return {
    ...state,
    ...stepJobs(world, state, worked, config),
    step: state.step + 1,
    players: shared(
      state.players,
      stepped.map(({ player }) => player),
    ),
  }
}
