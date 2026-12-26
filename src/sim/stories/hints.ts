import { todayOf } from "../clock"
import type { Config } from "../config"
import type { GameState } from "../state"
import type { World } from "../world"
import { awaitedFrom, pickBeat } from "./beats"
import type { DotLineId } from "./dotLines"
import { STORY_BEATS } from "./list"
import type { BeatId } from "./memory"

/*
 * What Dot Marsh has seen of what comes next, as she has driven it: see dot.ts.
 */

export const HINTS: Readonly<Record<BeatId, DotLineId>> = {
  "affair-1": "hintsHat",
  "affair-2": "hintsCall",
  "affair-3": "hintsBothPells",
  "affair-4-secret": "hintsBrown",
  "affair-5-secret": "hintsAlibi",
  "affair-4-told": "hintsPell",
  "affair-5-told": "hintsBusiness",
  "affair-4-collided": "hintsSuitcases",
  "affair-5-collided": "hintsCarKeys",
  "ostranders-0": "hintsOstranders",
  "ostranders-1": "hintsNeil",
  "ostranders-2": "hintsCarla",
  "ostranders-3": "hintsBothAgain",
  "ostranders-4-marry": "hintsWedding",
  "ostranders-4-friends": "hintsFriends",
  "ostranders-4-strangers": "hintsStrangers",
  "sally-1": "hintsJoan",
  "sally-2": "hintsGrandmother",
  "sally-3": "hintsCasserole",
  "sally-4": "hintsOffer",
  "sally-5-stays": "hintsStays",
  "sally-5-leaves": "hintsLeaves",
  "ida-1": "hintsIda",
  "ida-2": "hintsIdaAgain",
  "ida-3": "hintsIdaKnows",
  "bank-1": "hintsBank",
  "bank-2": "hintsLetter",
  "bank-3": "hintsCrewe",
  "bank-4": "hintsNovel",
  "dot-1": "hintsDot",
  "dot-2": "hintsNoise",
  "dot-3": "hintsPaysBack",
  "dot-4": "hintsLastRide",
}

/** The beat that tomorrow brings, as far as one can tell, or else the first after that. */
export const nextBeatOf = (
  world: World,
  state: GameState,
  config: Config,
): BeatId | undefined => {
  const day = todayOf(state, config) + 1
  const past = state.stories?.beats ?? []
  const inn = { world, state, day, config }
  const next = pickBeat(STORY_BEATS, day, past, inn, config.stories)
  if (next) return next.id
  const begun = new Set(
    STORY_BEATS.filter(({ id }) => past.some(({ beat }) => beat === id)).map(
      ({ story }) => story,
    ),
  )
  return STORY_BEATS.filter(
    ({ story, only }) => begun.has(story) && (!only || only(inn)),
  )
    .flatMap((beat) => {
      const from = awaitedFrom(beat, past, inn)
      return from === null ? [] : [{ id: beat.id, from }]
    })
    .toSorted((one, other) => one.from - other.from)
    .at(0)?.id
}
