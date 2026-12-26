import { describe, expect, it, vi } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import type { StoryBeat } from "@/src/sim/stories/story"
import { comingTomorrow, stepTrouble, stepTroubles } from "@/src/sim/troubles"
import { NO_STORIES, at, DAY, HOUR } from "../saturday"

/** What the made-up beat goes by, for a test to change. */
const beat = vi.hoisted(() => ({ ready: true, notWith: [] as string[] }))
vi.mock("@/src/sim/stories/list", () => ({
  STORY_BEATS: [
    {
      ...{ id: "affair-1", story: "affair" },
      comes: { from: 15 * 60, to: 16 * 60 },
      begins: () => 2,
      only: () => beat.ready,
      get notWith() {
        return beat.notWith
      },
      start: (_, state) => ({ ...state, goose: "gone" }),
    } satisfies StoryBeat,
  ],
}))

/** What is drawn as a day begins. */
const drawnOn = (day: number, config: Config = CONFIG): GameState => {
  const game = createGame(world, { seed: 3, players: ["ann"] })
  const keys = Object.fromEntries(
    Object.keys(game.keys).map((room) => [room, "rack" as const]),
  )
  const morning = at({ ...game, guests: [], keys }, day * DAY + 5 * HOUR)
  return { ...morning, ...stepTroubles(world, morning, config) }
}
const idsIn = ({ troubles }: GameState) => troubles.due.map(({ id }) => id)

describe("a beat of a story", () => {
  it("takes the place of the second event of its day", () => {
    const usual = idsIn(drawnOn(4, NO_STORIES))
    expect(idsIn(drawnOn(4))).toEqual([usual[0], "affair-1"])
    expect(idsIn(drawnOn(1))).toEqual(idsIn(drawnOn(1, NO_STORIES)))
  })

  it("leaves the draws of a day alone that doesn't suit it", () => {
    const usual = drawnOn(4, NO_STORIES)
    beat.ready = false
    expect(drawnOn(4).troubles).toEqual(usual.troubles)
    beat.ready = true
    beat.notWith = [idsIn(usual)[0]]
    expect(drawnOn(4).troubles).toEqual(usual.troubles)
    beat.notWith = []
  })

  it("is known the evening before, with the rest of the day", () => {
    const { troubles } = drawnOn(4)
    const evening = at(
      { ...drawnOn(3, NO_STORIES), troubles: drawnOn(4).troubles },
      3 * DAY + 20 * HOUR,
    )
    const before = { ...evening.troubles, day: 3, due: [], seen: [] }
    const random = createGame(world, { seed: 3, players: ["ann"] }).troubles
      .random
    expect(
      comingTomorrow(
        world,
        { ...evening, troubles: { ...before, random } },
        CONFIG,
      ),
    ).toEqual(troubles.due)
  })

  it("begins at its time, and is under way from then on", () => {
    const morning = drawnOn(4)
    const due = morning.troubles.due.find(({ id }) => id === "affair-1")!
    expect(due.at).toBeGreaterThanOrEqual(4 * DAY + 15 * HOUR)
    expect(due.at).toBeLessThan(4 * DAY + 16 * HOUR)
    const only = { ...morning.troubles, due: [due] }
    const begun = stepTrouble(
      world,
      at({ ...morning, troubles: only }, due.at),
      CONFIG,
    )
    expect(begun.goose).toBe("gone")
    expect(begun.stories?.beats).toEqual([
      { beat: "affair-1", day: 4, did: [] },
    ])
  })

  it("is one that saves hold, as is no event that there isn't", () => {
    const state = drawnOn(4)
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.troubles).toEqual(state.troubles)
    const { troubles } = state
    const wrong = [{ ...troubles.due[0], id: "affair-9" }]
    const other = { ...state, troubles: { ...troubles, due: wrong } }
    expect(stateOf(other, world)).toBeNull()
    expect(LATER_EVENTS.map(({ id }) => id)).not.toContain("affair-1")
  })
})
