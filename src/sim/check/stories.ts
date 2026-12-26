import { isOfStory, type StoryLineId } from "../stories/lines"
import {
  BEAT_IDS,
  DEEDS,
  type BeatId,
  type DeedId,
  type PastBeat,
  type Stories,
} from "../stories/memory"
import { isDay, isTrue, listOf, maybe, recordOf, setOf, where } from "./is"
import type { Is } from "./is"

/** One of these words. */
const oneOf =
  <T extends string>(all: readonly T[]): Is<T> =>
  (data): data is T =>
    all.some((each) => each === data)

/** What is said in one of them. */
export const isStoryLine: Is<StoryLineId> = (data): data is StoryLineId =>
  typeof data === "string" && isOfStory(data)

export const isBeat = oneOf<BeatId>(BEAT_IDS)

/** What is checked of the stories of many days. */
export const storiesIn = (): Is<Stories> =>
  recordOf<Stories>({
    beats: where(
      listOf(
        recordOf<PastBeat>({
          beat: isBeat,
          day: isDay,
          did: setOf(oneOf<DeedId>(DEEDS)),
          over: maybe(isTrue),
        }),
      ),
      (beats) =>
        new Set(beats.map(({ beat }) => beat)).size === beats.length &&
        beats.every(({ day }, i) => i === 0 || beats[i - 1].day <= day),
    ),
  })
