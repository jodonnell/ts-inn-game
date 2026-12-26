import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { awaitedFrom, isStoryOver } from "@/src/sim/stories/beats"
import { STORY_BEATS } from "@/src/sim/stories/list"
import type { BeatId, DeedId, PastBeat } from "@/src/sim/stories/memory"
import type { StoryBeat } from "@/src/sim/stories/story"
import { stepTroubles } from "@/src/sim/troubles"
import { at, DAY, HOUR } from "../saturday"
import { innAt } from "./playing"

/*
 * Which days all six stories have in many games of eight weeks. In six, those of a story that
 * begins late may not be over yet: the Ostranders come on whichever day is drawn for them. Only the days are gone through,
 * as they are drawn: what is done on each is drawn here, by chance, of all that can be. What
 * is played on one is in the tests of each story, and in bots there.
 */

const WEEKS = 8
const STORIES = [...new Set(STORY_BEATS.map(({ story }) => story))]

/** The ways that a beat can go which others go by. The type has one be found for each. */
const WAYS: Readonly<Record<BeatId, readonly (readonly DeedId[])[]>> = {
  "affair-1": [[], ["paid"]],
  "affair-2": [["lied"], ["hinted"], ["told"]],
  "affair-3": [["secret"], ["told"], ["collided"]],
  "affair-4-secret": [["kept"], ["refused"]],
  "affair-5-secret": [["lied"], ["hinted"], ["told"]],
  "affair-4-told": [[]],
  "affair-5-told": [[]],
  "affair-4-collided": [[]],
  "affair-5-collided": [["keys"], ["asleep"]],
  "ostranders-0": [[]],
  "ostranders-1": [["umbrellaKept"], ["umbrellaBinned"]],
  "ostranders-2": [["heAsked"], ["lookedWell"], []],
  "ostranders-3": [["marry"], ["friends"], ["strangers"]],
  "ostranders-4-marry": [["wed"]],
  "ostranders-4-friends": [[]],
  "ostranders-4-strangers": [[]],
  "sally-1": [["joanStays"], ["joanGone"]],
  "sally-2": [["lylePaid"], ["lyleUnpaid"]],
  "sally-3": [["casserolePut"], ["casseroleBinned"], []],
  "sally-4": [["raised"], ["sallySpoke"], ["leaves"]],
  "sally-5-stays": [[]],
  "sally-5-leaves": [["goodbye"]],
  "ida-1": [[], ["gaveBack"]],
  "ida-2": [[], ["gaveBack"]],
  "ida-3": [[], ["gaveBack"]],
  "bank-1": [["hurt"], ["mild"], ["coops"]],
  "bank-2": [[]],
  "bank-3": [["covered"], ["named"], ["booksRight"], ["filthy"], []],
  "bank-4": [[]],
  "dot-1": [["dotTold"], []],
  "dot-2": [["lent"], ["lyleMends"], []],
  "dot-3": [[]],
  "dot-4": [["onTheHouse"], []],
}

type Game = Readonly<{
  past: readonly PastBeat[]
  /** For how many days on which it could go on a story had waited for each of its beats. */
  waited: Readonly<Record<string, number>>
  /** The events of each day on which there was a beat. */
  together: readonly (readonly [StoryBeat, readonly string[]])[]
}>

const beatCalled = (id: string) => STORY_BEATS.find((beat) => beat.id === id)
const storyCalled = (id: string) => beatCalled(id)!.story

/** One of some, and the random numbers after that. */
const drawn = (random: number) => {
  let now = random
  return (below: number) => {
    const { value, random: next } = randomBelow(now, below)
    now = next
    return value
  }
}

const empty = { ...innAt(5 * HOUR, { day: 1 }), webs: {} }

const played = (seed: number): Game => {
  const chance = drawn(seedRandom(seed))
  const hiredFrom = 2 + chance(8)
  let state: GameState = {
    ...empty,
    troubles: { ...empty.troubles, day: 0, random: seedRandom(seed + 1000) },
  }
  const waited: Record<string, number> = {}
  const waits = new Map<string, number>()
  const together: (readonly [StoryBeat, readonly string[]])[] = []
  for (let day = 1; day < WEEKS * 7; day += 1) {
    const past = state.stories?.beats ?? []
    // Lyle stays for good, unless he takes the offer.
    const left = past.find(({ did }) => did.includes("leaves"))
    const hired = [hiredFrom, ...(left ? [left.day + 1] : [])]
    const handyman = { hired, random: 1, day }
    // On most days every room is taken.
    const isFull = chance(3) > 0
    const guests = isFull ? FULL.guests : []
    const now = { ...at(state, day * DAY + 5 * HOUR), guests, handyman }
    const inn = { ...{ world, state: now, day }, config: CONFIG }
    const { troubles } = stepTroubles(world, now, CONFIG)
    const ids = troubles.due.map(({ id }) => id)
    const beat = ids.map(beatCalled).find((each) => each !== undefined)
    if (beat) {
      // Those that begin a story wait for a place among the others.
      if (past.some((each) => storyCalled(each.beat) === beat.story))
        waited[beat.id] = waits.get(beat.id) ?? 0
      together.push([beat, ids.filter((id) => id !== beat.id)])
    }
    // No day counts on which one can't come, such as while the taxi is gone.
    for (const each of STORY_BEATS) {
      const from = awaitedFrom(each, past, inn)
      if (from !== null && day >= from && (!each.only || each.only(inn)))
        waits.set(each.id, 1 + (waits.get(each.id) ?? 0))
    }
    const comes: BeatId[] = [
      ...(ids.includes("ostranders") &&
      !past.some((each) => each.beat === "ostranders-0")
        ? (["ostranders-0"] as const)
        : []),
      ...(beat ? [beat.id] : []),
    ]
    const more = comes.map((id): PastBeat => {
      const ways = WAYS[id]
      return { beat: id, day, did: ways[chance(ways.length)], over: true }
    })
    state = {
      ...{ ...now, troubles: { ...troubles, due: [] } },
      ...(past.length + more.length > 0 && {
        stories: { ...now.stories, beats: [...past, ...more] },
      }),
    }
  }
  return { past: state.stories!.beats, waited, together }
}

const FULL = innAt(5 * HOUR, { day: 1, rooms: Object.keys(world.guestRooms) })
const GAMES = Array.from({ length: 200 }, (_, seed) => played(seed + 1))

describe("the days of all six stories, in many games", () => {
  it("bring each story to its end", () => {
    const open = GAMES.flatMap(({ past }, game) =>
      STORIES.filter((story) => !isStoryOver(STORY_BEATS, story, past)).map(
        (story) => `${story} in ${game}`,
      ),
    )
    expect(open).toEqual([])
  })

  it("let no beat wait for longer than a week", () => {
    const long = GAMES.flatMap(({ waited }) =>
      Object.entries(waited).filter(([, days]) => days > CONFIG.stories.waits),
    )
    expect(long).toEqual([])
  })

  it("never have two that get in each other's way", () => {
    for (const { together, past } of GAMES) {
      for (const [{ notWith = [] }, events] of together)
        expect(events.filter((id) => notWith.includes(id))).toEqual([])
      const ids = past.map(({ beat }) => beat)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})
