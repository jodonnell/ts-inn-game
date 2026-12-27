import { playStepAt } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import {
  endingAt,
  endingStartOf,
  TITLE,
  type EndingPart,
} from "@/src/sim/ending"
import { strikesWith } from "@/src/sim/lightning"
import { sceneRings, sceneStrikes, sceneTexts } from "@/src/sim/scene"
import type { GameState } from "@/src/sim/state"
import { nearnessOf, type Strike } from "@/src/shared/sim/lightning"
import { strikesFor } from "@/src/sim/storm"
import type { Sound } from "../sounds"

/** From strikes at least this near, thunder cracks before it rolls. */
const CRACKS = 0.5
/** How long the wind rises in assets/sfx/gust.wav before the door bangs. */
export const GUST_SECONDS = 1.6
/** How long the band runs up to the cut to black in assets/sfx/title-rise.wav. */
export const TITLE_RISES_SECONDS = 1.6
/** When the blows of the words come in assets/sfx/title.wav, in seconds. */
export const TITLE_BLOWS = [0, 1.2, 3.2] as const
/** How long after the first of the children the rest of their noise begins. */
const CHILDREN_AFTER_SECONDS = 1.6
/** How long assets/sfx/children.wav is, which goes on from its end without a seam. */
export const CHILDREN_SECONDS = 8

/** With states skipped, what is from longer ago than this isn't heard. */
const LATE_SECONDS = 0.5

/** A sound that comes at a set step, of the opening scene or of play. */
type Cue = Readonly<{ step: number; sound: Sound }>

/** What is heard at a set time: in the scene, of the storm and with the ending. */
export const createCues = (config: Config) => {
  const thunderOf = (strikes: readonly Strike[]) =>
    strikes.map((strike): Cue => ({
      step: strike.step + strike.thunderAfter,
      sound: nearnessOf(strike, config) >= CRACKS ? "thunderclap" : "rumble",
    }))
  const stepsOf = (seconds: number) =>
    Math.round(seconds * config.stepsPerSecond)
  /** What comes with the ending of this game, by when they have been served. */
  const endingCues = (state: GameState): readonly Cue[] => {
    const startOf = (part: EndingPart) => endingStartOf(part, state, config)
    const [firstWord, , lastWord] = TITLE.map(({ part }) => startOf(part))
    const children = startOf("children")
    const first = children + stepsOf(CHILDREN_AFTER_SECONDS)
    const every = stepsOf(CHILDREN_SECONDS)
    /** Their noise, over and over until the cut to black. */
    const noise = Array.from(
      { length: Math.ceil((startOf("black") - first) / every) },
      (_, i): Cue => ({ step: first + i * every, sound: "children" }),
    )
    return [
      { step: startOf("headlights"), sound: "bus" },
      { step: children, sound: "childrenBurst" },
      ...noise,
      {
        step: startOf("black") - stepsOf(TITLE_RISES_SECONDS),
        sound: "titleRise",
      },
      { step: firstWord, sound: "title" },
      { step: lastWord, sound: "bell" },
    ]
  }
  const cues = {
    scene: [
      ...sceneRings(config).map((step): Cue => ({ step, sound: "bell" })),
      ...thunderOf(sceneStrikes(config)),
      // The phone, on the nightstand
      ...sceneTexts(config).map((step): Cue => ({ step, sound: "buzz" })),
    ],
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
            thunderOf(
              strikesWith(
                strikesFor(state, playStepAt(state), config),
                ...([state, config] as const),
              ),
            ),
            ...([playStepAt(last), playStepAt(state)] as const),
          ),
    /** What comes with the end of the first day, if they are not in bed already. */
    endingDueIn: (last: GameState, state: GameState) =>
      endingAt(state, 0, config) === null
        ? undefined
        : dueAmong(endingCues(state), playStepAt(last), playStepAt(state)),
  }
}
