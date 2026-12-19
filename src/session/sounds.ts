import { CONFIG, type Config } from "@/src/sim/config"
import { bellRings, hearsBell } from "@/src/sim/opening"
import type { GameState } from "@/src/sim/state"
import { nearnessOf, strikesOf } from "@/src/sim/storm"
import type { World } from "@/src/sim/world"

/** What can be heard in the inn. */
export type Sound = "bell" | "drip" | "thunderclap" | "rumble"

/** From strikes at least this near, thunder cracks before it rolls. */
const CRACKS = 0.5
/** With states skipped, thunder from longer ago than this isn't heard. */
const THUNDER_LATE_SECONDS = 0.5

type EarsOptions = Readonly<{
  world: World
  /** Whose ears they are: what they hear depends on this player's room. */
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

  const thunder = strikesOf(config).map((strike) => ({
    step: strike.step + strike.thunderAfter,
    sound:
      nearnessOf(strike, config) >= CRACKS
        ? ("thunderclap" as const)
        : ("rumble" as const),
  }))
  const mostLate = THUNDER_LATE_SECONDS * config.stepsPerSecond

  return (state: GameState) => {
    const last = before
    before = state
    if (!last) return
    const room = roomIn(state)
    // With states skipped, they may have left since it rang.
    const wasByBell = [roomIn(last), room].some(
      (each) => each !== undefined && hearsBell(world, each),
    )
    if (bellRings(state) > bellRings(last) && wasByBell) play("bell")
    if (
      dropsLanded(state) > dropsLanded(last) &&
      room !== undefined &&
      hasLeak(room)
    ) {
      play("drip")
    }
    const heard = thunder.find(
      ({ step }) =>
        step > last.step && step <= state.step && step > state.step - mostLate,
    )
    // The whole inn hears it.
    if (heard && room !== undefined) play(heard.sound)
  }
}
