import { describe, expect, it, vi } from "vitest"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { StoryBeat } from "@/src/sim/stories/story"
import { STORY_NAMES } from "@/src/sim/stories/tryOut"
import { minutesOf } from "../saturday"

vi.mock("@/src/sim/stories/list", () => {
  const beat = {
    ...{ story: "bank", comes: { from: 11 * 60, to: 12 * 60 } },
    start: (_, state) => state,
  } satisfies Omit<StoryBeat, "id">
  return {
    STORY_BEATS: [
      { ...beat, id: "bank-1", begins: () => 2 },
      {
        ...{ ...beat, id: "bank-2", after: { beat: "bank-1", days: 2 } },
        tryOut: { past: { "bank-2": [["bank-1", "hurt"]] } },
      },
      {
        ...{ ...beat, id: "bank-3", after: { beat: "bank-2", days: 3 } },
        tryOut: {
          prepare: (_, state) => ({ ...state, takenBefore: 7 }),
          past: {
            "bank-3-covered": [
              ["bank-1", "hurt"],
              ["bank-2", "covered"],
            ],
            "bank-3-named": [["bank-1"], ["bank-2", "named"]],
          },
        },
      },
    ] satisfies StoryBeat[],
  }
})

const begun = (event: string, day?: number) =>
  laterDay(world, { seed: 1, players: ["ann"], event, day })

describe("a game that begins before a beat of a story", () => {
  it("can be asked for by the beat, or by what was done before it", () => {
    expect(STORY_NAMES).toEqual([
      ...["bank-1", "bank-2", "bank-3"],
      ...["bank-3-covered", "bank-3-named"],
    ])
  })

  it("begins shortly before it, on the first day on which it may come", () => {
    const state = begun("bank-1")
    expect(todayOf(state, CONFIG)).toBe(2)
    expect(state.troubles.due.map(({ id }) => id)).toEqual(["bank-1"])
    const wait = state.troubles.due[0].at - minutesOf(state)
    expect(wait).toBeGreaterThan(0)
    expect(wait).toBeLessThan(60)
    expect(state.stories).toBeUndefined()
    expect(stateOf(state, world)).toBe(state)
  })

  it("has what was done before it, as many days before as it takes", () => {
    const covered = begun("bank-3-covered")
    expect(covered.stories?.beats).toEqual([
      { beat: "bank-1", day: 2, did: ["hurt"], over: true },
      { beat: "bank-2", day: 4, did: ["covered"], over: true },
    ])
    expect(todayOf(covered, CONFIG)).toBe(7)
    expect(covered.takenBefore).toBe(7)
    expect(stateOf(covered, world)).toBe(covered)
    const [, call] = begun("bank-3-named").stories!.beats
    expect(call.did).toEqual(["named"])
    // Asked for by itself, it is as the first of its ways has it.
    expect(begun("bank-3").stories).toEqual(covered.stories)
  })

  it("is on the day that is asked for, with the rest before that", () => {
    const later = begun("bank-3-covered", 9)
    expect(todayOf(later, CONFIG)).toBe(9)
    expect(later.stories?.beats.map(({ day }) => day)).toEqual([4, 6])
    const sooner = begun("bank-3-covered", 4)
    expect(todayOf(sooner, CONFIG)).toBe(4)
    expect(sooner.stories?.beats.map(({ day }) => day)).toEqual([0, 1])
    expect(stateOf(sooner, world)).toBe(sooner)
  })
})
