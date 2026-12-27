import { isOfStory, type StoryLineId } from "../stories/lines"
import {
  BEAT_IDS,
  CAST_DOES,
  CAST_IDS,
  DEEDS,
  type BeatId,
  type CastId,
  type CastMember,
  type DeedId,
  type PastBeat,
  type Stories,
} from "../stories/memory"
import type { World } from "../world"
import {
  isDay,
  isStep,
  isTrue,
  keyOf,
  listOf,
  maybe,
  recordOf,
  setOf,
  where,
  whole,
} from "@/src/shared/sim/is"
import { isSaid, placesIn } from "./places"
import type { Is } from "@/src/shared/sim/is"

/** One of these words. */
const oneOf =
  <T extends string>(all: readonly T[]): Is<T> =>
  (data): data is T =>
    all.some((each) => each === data)

/** What is said in one of them. */
export const isStoryLine: Is<StoryLineId> = (data): data is StoryLineId =>
  typeof data === "string" && isOfStory(data)

export const isBeat = oneOf<BeatId>(BEAT_IDS)

const isRudeness: Is<1 | 2 | 3> = (data): data is 1 | 2 | 3 => whole(1, 3)(data)

/** What is checked of the stories of many days. */
export const storiesIn = (world: World): Is<Stories> => {
  const { isPlace, isThrough } = placesIn(world)
  const isMember = recordOf<CastMember>({
    who: oneOf<CastId>(CAST_IDS),
    place: isPlace,
    through: maybe(isThrough),
    does: oneOf(CAST_DOES),
    since: isStep,
    says: maybe(isSaid),
    toTell: maybe(isStoryLine),
    seat: maybe(
      keyOf(Object.fromEntries(world.seats.map(({ id }) => [id, 0]))),
    ),
    times: maybe(whole(1, 100)),
  })
  return recordOf<Stories>({
    letters: maybe(isRudeness),
    cast: maybe(
      where(
        listOf(isMember),
        (cast) =>
          cast.length > 0 &&
          new Set(cast.map(({ who }) => who)).size === cast.length,
      ),
    ),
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
}
