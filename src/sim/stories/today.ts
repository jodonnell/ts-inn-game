import { MINUTES_PER_DAY, dayOf, timeOf } from "../clock"
import type { Config } from "../config"
import type { GameState, Troubles } from "../state"
import type { World } from "../world"
import { pickBeat, timeOfBeat } from "./beats"
import { STORY_BEATS } from "./list"
import type { BeatId } from "./memory"
import type { Inn } from "./story"

/*
 * What the stories of many days have to do with one day: which beat it brings, if any, and
 * how that begins. It is one of the things that are due on it, as the events of that day are:
 * see troubles.ts.
 */

type Due = Troubles["due"][number]

/** When a beat begins on a day, as what is due on that. */
export const dueOf = (id: BeatId, day: number): Due => {
  const beat = STORY_BEATS.find((each) => each.id === id)!
  return { id, at: day * MINUTES_PER_DAY + timeOfBeat(beat, day) }
}

/** The beat of a day that brings these events, if they let one come. */
export const beatDue = (
  inn: Inn,
  events: readonly string[],
): Due | undefined => {
  const { state, day, config } = inn
  // One that doesn't go with them waits for another day, and leaves this one to the others.
  const beats = STORY_BEATS.map((beat) =>
    beat.notWith?.some((id) => events.includes(id))
      ? { ...beat, only: () => false }
      : beat,
  )
  const past = state.stories?.beats ?? []
  const beat = pickBeat(beats, day, past, inn, config.stories)
  return beat && dueOf(beat.id, day)
}

/** The state in which a beat is under way, or the same if this is none. */
export const beginBeat = (
  world: World,
  state: GameState,
  id: string,
  config: Config,
): GameState => {
  const beat = STORY_BEATS.find((each) => each.id === id)
  if (!beat) return state
  const { beats = [], ...rest } = state.stories ?? {}
  const day = dayOf(timeOf(state, config), config)
  const begun = { beat: beat.id, day, did: [] }
  return beat.start(
    world,
    { ...state, stories: { ...rest, beats: [...beats, begun] } },
    config,
  )
}
