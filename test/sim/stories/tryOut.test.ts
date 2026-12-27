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
    ...{ story: "affair", comes: { from: 11 * 60, to: 12 * 60 } },
    start: (_, state) => state,
  } satisfies Omit<StoryBeat, "id">
  return {
    STORY_BEATS: [
      { ...beat, id: "affair-1", begins: () => 2 },
      {
        ...{ ...beat, id: "affair-2", after: { beat: "affair-1", days: 2 } },
        tryOut: { past: { "affair-2": [["affair-1", "paid"]] } },
      },
      {
        ...{ ...beat, id: "affair-3", after: { beat: "affair-2", days: 3 } },
        tryOut: {
          prepare: (_, state) => ({ ...state, takenBefore: 7 }),
          past: {
            "affair-3-told": [
              ["affair-1", "paid"],
              ["affair-2", "told"],
            ],
            "affair-3-lied": [["affair-1"], ["affair-2", "lied"]],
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
      ...["affair-1", "affair-2", "affair-3"],
      ...["affair-3-told", "affair-3-lied"],
    ])
  })

  it("begins shortly before it, on the first day on which it may come", () => {
    const state = begun("affair-1")
    expect(todayOf(state, CONFIG)).toBe(2)
    expect(state.troubles.due.map(({ id }) => id)).toEqual(["affair-1"])
    const wait = state.troubles.due[0].at - minutesOf(state)
    expect(wait).toBeGreaterThan(0)
    expect(wait).toBeLessThan(60)
    expect(state.stories).toBeUndefined()
    expect(stateOf(state, world)).toBe(state)
  })

  it("has what was done before it, as many days before as it takes", () => {
    const told = begun("affair-3-told")
    expect(told.stories?.beats).toEqual([
      { beat: "affair-1", day: 2, did: ["paid"], over: true },
      { beat: "affair-2", day: 4, did: ["told"], over: true },
    ])
    expect(todayOf(told, CONFIG)).toBe(7)
    expect(told.takenBefore).toBe(7)
    expect(stateOf(told, world)).toBe(told)
    const [, call] = begun("affair-3-lied").stories!.beats
    expect(call.did).toEqual(["lied"])
    // Asked for by itself, it is as the first of its ways has it.
    expect(begun("affair-3").stories).toEqual(told.stories)
  })

  it("is on the day that is asked for, with the rest before that", () => {
    const later = begun("affair-3-told", 9)
    expect(todayOf(later, CONFIG)).toBe(9)
    expect(later.stories?.beats.map(({ day }) => day)).toEqual([4, 6])
    const sooner = begun("affair-3-told", 4)
    expect(todayOf(sooner, CONFIG)).toBe(4)
    expect(sooner.stories?.beats.map(({ day }) => day)).toEqual([0, 1])
    expect(stateOf(sooner, world)).toBe(sooner)
  })
})
