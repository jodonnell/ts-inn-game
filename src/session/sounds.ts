import { CONFIG, type Config } from "@/src/sim/config"
import { bellRings } from "@/src/sim/opening"
import type { GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"

/** What can be heard in the inn. */
export type Sound = "bell" | "drip"

type EarsOptions = Readonly<{
  world: World
  /** Whose ears they are: they hear only the room this player is in. */
  playerId: string
  play: (sound: Sound) => void
  config?: Config
}>

/**
 * Works out what a player hears. Give it a game's states in order, the first
 * one too, as `watch` does. It may skip some. The first is always silent, so
 * loading a game or coming back to it repeats nothing.
 */
export const createEars = ({
  world,
  playerId,
  play,
  config = CONFIG,
}: EarsOptions) => {
  let before: GameState | undefined

  const roomIn = (state: GameState) =>
    state.players.find(({ id }) => id === playerId)?.place.map

  const dropsLanded = ({ step }: GameState) =>
    Math.floor(step / config.dripSteps)
  /** Whether it's contained or not: the drops then fall into the bucket. */
  const hasLeak = (room: string) =>
    world.maps[room].fixtures.some(({ type }) => type === "leak")

  return (state: GameState) => {
    const last = before
    before = state
    if (!last) return
    const room = roomIn(state)
    // With states skipped, they may have left since it rang.
    const wasByBell = [roomIn(last), room].includes(world.desk.map)
    if (bellRings(state) > bellRings(last) && wasByBell) play("bell")
    if (
      dropsLanded(state) > dropsLanded(last) &&
      room !== undefined &&
      hasLeak(room)
    ) {
      play("drip")
    }
  }
}
