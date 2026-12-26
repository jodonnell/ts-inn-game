import { MINUTES_PER_DAY, dayOf, timeOf } from "../clock"
import type { Config } from "../config"
import type { GameState, Troubles } from "../state"
import type { World } from "../world"
import { bookedOn, pickBeat, timeOfBeat } from "./beats"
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

/** The events that can't come on a day, as it is kept for a beat that doesn't go with them. */
export const notOnDayOf = (inn: Inn): readonly string[] => {
  const past = inn.state.stories?.beats
  if (!past) return []
  return bookedOn(STORY_BEATS, inn.day, past, inn)?.notWith ?? []
}

/** The beat of a day that brings these events, if they let one come. */
export const beatDue = (
  inn: Inn,
  events: readonly string[],
): Due | undefined => {
  const { state, day, config } = inn
  const past = state.stories?.beats ?? []
  const beat = pickBeat(
    ...([STORY_BEATS, day, past, inn, config.stories, events] as const),
  )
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
