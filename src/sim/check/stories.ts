import { isOfStory, type StoryLineId } from "../stories/lines"
import {
  BEAT_IDS,
  CAST_DOES,
  CAST_IDS,
  CUE_IDS,
  DEEDS,
  type BeatId,
  type CastId,
  type CastMember,
  type CueId,
  type DeedId,
  type PastBeat,
  type StoryCall,
  type Suitcase,
  type Stories,
} from "../stories/memory"
import { QUARREL_IDS, type QuarrelId } from "../stories/quarrels"
import type { Config } from "../config"
import { STORY_THINGS, type StoryThing } from "../keepsakes"
import { DIALOGUE } from "../dialogue"
import type { World } from "../world"
import {
  isDay,
  isMinute,
  isStep,
  isTrue,
  keyOf,
  listOf,
  maybe,
  recordOf,
  isId,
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
export const storiesIn = (world: World, config: Config): Is<Stories> => {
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
    hisRoom: maybe(keyOf(world.guestRooms)),
    herRoom: maybe(keyOf(world.guestRooms)),
    hidden: maybe(
      recordOf<NonNullable<Stories["hidden"]>>({
        thing: oneOf<StoryThing>(STORY_THINGS),
        room: keyOf(world.guestRooms),
      }),
    ),
    ida: maybe(
      recordOf<Suitcase>({
        room: keyOf(world.guestRooms),
        case: maybe(oneOf(["desk", "hers"] as const)),
        lacks: maybe(oneOf(["money", "letter"] as const)),
        on: maybe(isDay),
      }),
    ),
    dotOn: maybe(isDay),
    letters: maybe(isRudeness),
    joan: maybe(isId),
    tells: maybe(
      where(
        recordOf<NonNullable<Stories["tells"]>>({
          ...{ sally: maybe(isStoryLine), lyle: maybe(isStoryLine) },
        }),
        (tells) => Object.keys(tells).length > 0,
      ),
    ),
    quarrels: maybe(
      recordOf<NonNullable<Stories["quarrels"]>>({
        told: setOf(oneOf<QuarrelId>(QUARREL_IDS)),
        on: isDay,
      }),
    ),
    words: maybe(
      recordOf<NonNullable<Stories["words"]>>({
        quarrel: oneOf<QuarrelId>(QUARREL_IDS),
        since: isStep,
      }),
    ),
    cast: maybe(
      where(
        listOf(isMember),
        (cast) =>
          cast.length > 0 &&
          new Set(cast.map(({ who }) => who)).size === cast.length,
      ),
    ),
    calls: maybe(
      where(
        listOf(
          recordOf<StoryCall>({
            line: isStoryLine,
            ringsAt: isMinute,
            missed: maybe(whole(1, config.stories.calls.tries - 1)),
          }),
        ),
        (calls) =>
          calls.length > 0 &&
          new Set(calls.map(({ line }) => line)).size === calls.length &&
          calls.every(({ line }) => DIALOGUE[line].isByPhone),
      ),
    ),
    cues: maybe(
      where(
        listOf(recordOf({ cue: oneOf<CueId>(CUE_IDS), at: isMinute })),
        (cues) =>
          cues.length > 0 &&
          new Set(cues.map(({ cue }) => cue)).size === cues.length,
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
