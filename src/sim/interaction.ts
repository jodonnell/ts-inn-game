import type { Config } from "./config"
import { nearestInReach } from "./reach"
import type { GameState, Player } from "./state"
import type { Door, Fixture, World } from "./world"

/** What a tap would act on. */
export type TapTarget = Readonly<{ kind: "door"; door: Door }>

/**
 * What interact would do for one player. A tap and a hold are answered apart,
 * so something to clean never hides something to tap.
 */
export type Interactions = Readonly<{
  tap: TapTarget | null
  /** The fixture that holding would work on. */
  hold: Fixture | null
}>

/** Doors come last: anything else in reach to tap goes ahead of them. */
const tapTarget = (
  world: World,
  { place }: Player,
  config: Config,
): TapTarget | null => {
  const door = nearestInReach(place, world.maps[place.map].doors, config)
  if (door) return { kind: "door", door }
  return null
}

/** The fixture in reach that still needs work. */
const holdTarget = (
  world: World,
  state: GameState,
  { place }: Player,
  config: Config,
): Fixture | null => {
  const needingWork = world.maps[place.map].fixtures.filter(
    ({ id }) => !state.fixtures[id].done,
  )
  return nearestInReach(place, needingWork, config) ?? null
}

/**
 * The one answer to what interact does for a player, from where they stand.
 * The rules act on it and the prompts show it, so they agree for the same
 * state and place. A press is answered after that step's walk, which can give
 * a different answer from the prompt the player last saw.
 */
export const interactionsOf = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): Interactions => ({
  tap: tapTarget(world, player, config),
  hold: holdTarget(world, state, player, config),
})
