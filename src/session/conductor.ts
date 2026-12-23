import { frenzyOf } from "@/src/sim/frenzy"
import type { GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"

type ConductorOptions = Readonly<{
  world: World
  /** Whose music it is: it is quieter while this player talks to somebody. */
  playerId: string
  /** How frantic it is, from 0 to 1, or null for no music. */
  follow: (frenzy: number | null, isTalking: boolean) => void
}>

/** Tells the music what to go by. Give it a game's states in order, as `watch` does. */
export const createConductor =
  ({ world, playerId, follow }: ConductorOptions) =>
  (state: GameState) => {
    const player = state.players.find(({ id }) => id === playerId)
    follow(frenzyOf(world, state), player?.talk !== undefined)
  }
