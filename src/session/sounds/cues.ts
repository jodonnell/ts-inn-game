import { playStepAt } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { strikesWith } from "@/src/sim/lightning"
import { sceneRings, sceneStrikes, sceneTexts } from "@/src/sim/scene"
import type { GameState } from "@/src/sim/state"
import { nearnessOf, strikesOf, type Strike } from "@/src/sim/storm"
import type { Sound } from "../sounds"

/** From strikes at least this near, thunder cracks before it rolls. */
const CRACKS = 0.5
/** How long the wind rises in assets/sfx/gust.wav before the door bangs. */
export const GUST_SECONDS = 1.6
/** With states skipped, what is from longer ago than this isn't heard. */
const LATE_SECONDS = 0.5

/** A sound that comes at a set step, of the opening scene or of play. */
type Cue = Readonly<{ step: number; sound: Sound }>

/** What is heard at a set time: in the scene and of the storm. */
export const createCues = (config: Config) => {
  const thunderOf = (strikes: readonly Strike[]) =>
    strikes.map((strike): Cue => ({
      step: strike.step + strike.thunderAfter,
      sound: nearnessOf(strike, config) >= CRACKS ? "thunderclap" : "rumble",
    }))
  const storm = strikesOf(config)
  const cues = {
    scene: [
      ...sceneRings(config).map((step): Cue => ({ step, sound: "bell" })),
      ...thunderOf(sceneStrikes(config)),
      // The phone, on the nightstand
      ...sceneTexts(config).map((step): Cue => ({ step, sound: "buzz" })),
    ],
    play: thunderOf(storm),
  }
  const mostLate = LATE_SECONDS * config.stepsPerSecond
  /** What was due after one step and by another, if it isn't too late. */
  const dueAmong = (among: readonly Cue[], after: number, by: number) =>
    among.find(({ step }) => step > after && step <= by && step > by - mostLate)
      ?.sound

  return {
    mostLate,
    /** What was due since the state before, in the scene or of the storm. */
    dueIn: (last: GameState, state: GameState) =>
      state.playFrom === null
        ? dueAmong(cues.scene, last.step, state.step)
        : dueAmong(
            state.power === null
              ? cues.play
              : thunderOf(strikesWith(storm, state, config)),
            ...([playStepAt(last), playStepAt(state)] as const),
          ),
  }
}
