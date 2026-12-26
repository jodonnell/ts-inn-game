import type { Config } from "../config"
import { STORY_BEATS } from "./list"
import type { PastBeat, Stories } from "./memory"
import type { StoryBeat, StoryStep } from "./story"

/*
 * What a game needs that begins shortly before a beat of a story, to try it out: the beat that
 * a name stands for, and what was done in those before it. See laterDay.ts. No game of players
 * goes by any of it.
 */

/** All that beats can be asked for by: each by its id, and those with a past also by that. */
export const STORY_NAMES: readonly string[] = [
  ...new Set(
    STORY_BEATS.flatMap(({ id, tryOut }) => [
      id,
      ...Object.keys(tryOut?.past ?? {}),
    ]),
  ),
]

/** The beat that is asked for by a name, if it is one of a story. */
export const beatCalled = (name: string): StoryBeat | undefined =>
  STORY_BEATS.find(
    ({ id, tryOut }) => id === name || Object.hasOwn(tryOut?.past ?? {}, name),
  )

/** What was done before a beat by the name it is asked for by, or as the first of them has it. */
const stepsOf = (
  { tryOut: { past = {} } = {} }: StoryBeat,
  name: string,
): readonly StoryStep[] => past[name] ?? Object.values(past)[0] ?? []

/** The days of beats that follow each other as soon as they may, from the first possible one. */
const daysOf = (beat: StoryBeat, steps: readonly StoryStep[], config: Config) =>
  steps
    .map(([id]) => STORY_BEATS.find((each) => each.id === id)!)
    .concat(beat)
    .reduce<number[]>(
      (days, { after }) => [
        ...days,
        days.length === 0
          ? config.stories.fromDay
          : days.at(-1)! + (after?.days ?? 0),
      ],
      [],
    )

/** The first day on which a beat may come with what was done before it. */
export const firstDayOfBeat = (
  beat: StoryBeat,
  name: string,
  config: Config,
): number => daysOf(beat, stepsOf(beat, name), config).at(-1)!

/** What the inn remembers on the day of a beat, or nothing if there was none before it. */
export const storiesBefore = (
  beat: StoryBeat,
  name: string,
  day: number,
  config: Config,
): Readonly<{ stories?: Stories }> => {
  const steps = stepsOf(beat, name)
  if (steps.length === 0) return {}
  const days = daysOf(beat, steps, config)
  const later = day - days.at(-1)!
  const beats = steps.map(([id, ...did], i): PastBeat => ({
    ...{ beat: id, day: Math.max(days[i] + later, 0) },
    ...{ did, over: true },
  }))
  return { stories: { beats } }
}
