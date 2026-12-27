import { playStepAt } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { strikesWith } from "@/src/sim/lightning"
import type { GameState } from "@/src/sim/state"
import { nearnessOf, strikesOf, type Strike } from "@/src/sim/storm"
import type { Sound } from "../sounds"

/** From strikes at least this near, thunder cracks before it rolls. */
const CRACKS = 0.5
/** With states skipped, what is from longer ago than this isn't heard. */
const LATE_SECONDS = 0.5

/** A sound that comes at a set step. */
type Cue = Readonly<{ step: number; sound: Sound }>

/** What is heard at a set time: the thunder. */
export const createCues = (config: Config) => {
  const thunderOf = (strikes: readonly Strike[]) =>
    strikes.map((strike): Cue => ({
      step: strike.step + strike.thunderAfter,
      sound: nearnessOf(strike, config) >= CRACKS ? "thunderclap" : "rumble",
    }))
  const storm = strikesOf(config)
  const usual = thunderOf(storm)
  const mostLate = LATE_SECONDS * config.stepsPerSecond
  /** What was due after one step and by another, if it isn't too late. */
  const dueAmong = (among: readonly Cue[], after: number, by: number) =>
    among.find(({ step }) => step > after && step <= by && step > by - mostLate)
      ?.sound

  return {
    mostLate,
    /** What was due since the state before. */
    dueIn: (last: GameState, state: GameState) =>
      dueAmong(
        state.power === null
          ? usual
          : thunderOf(strikesWith(storm, state, config)),
        ...([playStepAt(last), playStepAt(state)] as const),
      ),
  }
}
