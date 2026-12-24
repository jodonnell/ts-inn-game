import type { Config } from "@/src/sim/config"
import { roomsInView } from "@/src/sim/doors"
import type { GameState } from "@/src/sim/state"
import { roomAt, type Place, type World } from "@/src/sim/world"

/**
 * How something is heard: as loud as it can be from within the first, in tiles, and
 * silent from the other. Through walls it is only so much of that, or nothing.
 */
export type Heard = Readonly<{
  loud: number
  silent: number
  throughWalls?: number
}>

/** Where a player is, and how loud what is elsewhere is for them. */
export const createListener = (
  world: World,
  playerId: string,
  config: Config,
) => {
  const placeIn = (state: GameState) =>
    state.players.find(({ id }) => id === playerId)?.place
  const roomIn = (state: GameState) => {
    const place = placeIn(state)
    return place && roomAt(world, place)
  }

  /**
   * How loud something is that is heard at a place, from 0 to 1, and how much of that
   * through walls, if anything.
   */
  const loudnessAt = (
    state: GameState,
    at: Place,
    { loud, silent, throughWalls = 0 }: Heard,
  ) => {
    const [ears, room] = [placeIn(state)!, roomIn(state)!]
    const isInView = roomsInView(world, state.doors, room).includes(
      roomAt(world, at),
    )
    const far = Math.hypot(ears.x - at.x, ears.y - at.y) / config.unitsPerTile
    const near = Math.min(1, Math.max(0, (silent - far) / (silent - loud)))
    return isInView ? near : throughWalls * near
  }
  return { placeIn, roomIn, loudnessAt }
}
export type Listener = ReturnType<typeof createListener>
