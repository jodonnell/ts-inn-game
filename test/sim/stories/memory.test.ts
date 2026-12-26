import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import type { Stories } from "@/src/sim/stories/memory"
import { at, DAY, HOUR } from "../saturday"

type Beats = Stories["beats"]

/** A game on its sixth day, in which all this has been. */
const remembering = (beats: Beats): GameState => {
  const game = createGame(world, { seed: 1, players: ["ann"] })
  return {
    ...at(game, 5 * DAY + 9 * HOUR),
    ...{ guests: [], stories: { beats } },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
  }
}
const BEATS: Beats = [
  { beat: "affair-1", day: 2, did: ["paid", "earringKept"], over: true },
  { beat: "affair-2", day: 5, did: [] },
]
const isRight = (beats: Beats) =>
  stateOf(remembering(beats), world, CONFIG) !== null

describe("what the inn remembers of its stories", () => {
  it("is nothing as a game begins", () => {
    const { stories } = createGame(world, { seed: 1, players: ["ann"] })
    expect(stories).toBeUndefined()
  })

  it("is which beats have been, on which day, and what was done", () => {
    expect(isRight(BEATS)).toBe(true)
  })

  it("survives a save", () => {
    const state = remembering(BEATS)
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.stories).toEqual(state.stories)
  })

  it("has no beat twice, none that is still to come, and none out of order", () => {
    const [one, two] = BEATS
    expect(isRight([one, { ...one, day: 4 }])).toBe(false)
    expect(isRight([one, { ...two, day: 6 }])).toBe(false)
    expect(isRight([two, one])).toBe(false)
  })

  it("knows of no beat or deed that there isn't", () => {
    const [one] = BEATS
    expect(isRight([{ ...one, beat: "affair-9" as "affair-1" }])).toBe(false)
    expect(isRight([{ ...one, did: ["danced" as "paid"] }])).toBe(false)
    expect(isRight([{ ...one, did: ["paid", "paid"] }])).toBe(false)
  })
})
