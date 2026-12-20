import { CONFIG, type Config } from "@/src/sim/config"
import { playStepAt } from "@/src/sim/clock"
import { litterIn } from "@/src/sim/litter"
import { hearsBell } from "@/src/sim/opening"
import { sceneRings, sceneStrikes, sceneTexts } from "@/src/sim/scene"
import type { GameState } from "@/src/sim/state"
import { nearnessOf, strikesOf, type Strike } from "@/src/sim/storm"
import type { World } from "@/src/sim/world"

/** What can be heard in the inn. */
export type Sound =
  "bell" | "drip" | "thunderclap" | "rumble" | "buzz" | "rustle"

/** From strikes at least this near, thunder cracks before it rolls. */
const CRACKS = 0.5
/** With states skipped, what is from longer ago than this isn't heard. */
const LATE_SECONDS = 0.5

/** A sound that comes at a set step, of the opening scene or of play. */
type Cue = Readonly<{ step: number; sound: Sound }>

type EarsOptions = Readonly<{
  world: World
  /** Whose ears they are: what they hear depends on this player's room. */
  playerId: string
  play: (sound: Sound) => void
  /**
   * Ends every sound, also those still waiting to start. It is called as play
   * begins, for nothing of a skipped scene to be heard in it.
   */
  hush: () => void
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
  hush,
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

  const thunderOf = (strikes: readonly Strike[]) =>
    strikes.map((strike): Cue => ({
      step: strike.step + strike.thunderAfter,
      sound: nearnessOf(strike, config) >= CRACKS ? "thunderclap" : "rumble",
    }))
  const cues = {
    scene: [
      ...sceneRings(config).map((step): Cue => ({ step, sound: "bell" })),
      ...thunderOf(sceneStrikes(config)),
      // The phone, on the nightstand
      ...sceneTexts(config).map((step): Cue => ({ step, sound: "buzz" })),
    ],
    play: thunderOf(strikesOf(config)),
  }
  const mostLate = LATE_SECONDS * config.stepsPerSecond
  /** What was due after one step and by another, if it isn't too late. */
  const dueIn = (among: readonly Cue[], after: number, by: number) =>
    among.find(({ step }) => step > after && step <= by && step > by - mostLate)
      ?.sound

  return (state: GameState) => {
    const last = before
    before = state
    if (!last) return
    const isScene = state.playFrom === null
    if (!isScene && last.playFrom === null) hush()
    const room = roomIn(state)
    if (room === undefined) return
    if (dropsLanded(state) > dropsLanded(last) && hasLeak(room)) play("drip")
    const lying = (then: GameState) => litterIn(world, then, room).length
    if (lying(state) < lying(last)) play("rustle")
    const due = isScene
      ? dueIn(cues.scene, last.step, state.step)
      : dueIn(cues.play, playStepAt(last), playStepAt(state))
    // The whole inn hears thunder, and everyone in the scene the phone.
    if (due && (due !== "bell" || hearsBell(world, room))) play(due)
  }
}
