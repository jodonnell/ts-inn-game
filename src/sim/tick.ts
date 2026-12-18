import { CONFIG, type Config } from "./config"
import { goThrough } from "./doors"
import { inputOf, type Inputs, type PlayerInput } from "./input"
import { interactionsOf } from "./interaction"
import { stepJobs } from "./jobs"
import { tapKey, type KeyTap } from "./keys"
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

/** What a player does in a step. Only `player` is theirs alone to change. */
type Stepped = Readonly<{
  player: Player
  /** The id of the job they worked on. */
  worked: string | null
  /** A tap at something others can tap too, still to be settled among them. */
  tapped: KeyTap | null
}>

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
    return { player: walked, worked: null, tapped: null }
  }
  const can = interactionsOf(world, state, walked, config)
  const press = stepPress(workIn, input, can, config)
  const pressed = withWorkIn(walked, press.workIn)
  const worked = press.action === "work" && can.hold ? can.hold.id : null
  const tap = press.action === "tap" ? can.tap : null
  if (tap?.kind === "door") {
    const player = goThrough(world, pressed, tap.door)
    return { player, worked, tapped: null }
  }
  return { player: pressed, worked, tapped: tap }
}

/**
 * The state after every tap at something shared, one player at a time in the
 * order they are listed. So the first of two reaching for a key gets it.
 */
const settleTaps = (
  { keys }: GameState,
  stepped: readonly Stepped[],
): Pick<GameState, "keys"> => ({
  keys: stepped.reduce(
    (current, { player, tapped }) =>
      tapped ? tapKey(current, tapped, player.id) : current,
    keys,
  ),
})

/**
 * Runs one step of the game. It returns a new state, sharing what didn't
 * change, and never writes to anything it is given.
 *
 * Everyone chooses what to do from the state as the step began, so their order
 * doesn't matter for walking, doors or work. It matters only when several tap
 * the same shared thing: see `settleTaps`.
 */
export const tick: Tick = (world, state, inputs, config = CONFIG) => {
  const stepped = state.players.map((player) =>
    stepPlayer(world, state, player, inputOf(inputs, player.id), config),
  )
  const worked = stepped.flatMap(({ worked }) => worked ?? [])
  return {
    ...state,
    ...settleTaps(state, stepped),
    ...stepJobs(world, state, worked, config),
    step: state.step + 1,
    players: shared(
      state.players,
      stepped.map(({ player }) => player),
    ),
  }
}
