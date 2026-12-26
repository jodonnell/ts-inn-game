import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { innWorld as world } from "@/src/sim/rooms"
import { AFFAIR_BEATS } from "@/src/sim/stories/affair"
import { isStoryOver } from "@/src/sim/stories/beats"
import { botOf, playedThrough } from "./bot"

const ROOMS = Object.keys(world.guestRooms)

describe("the affair, played through by a bot", () => {
  it.each([
    ["gives the first answer to everything", { picks: 0, gives: true }],
    ["gives the second answer", { picks: 1, gives: true }],
    ["gives the last answer", { picks: -1, gives: true }],
    ["gives them rooms, and says nothing", { gives: true }],
    ["does nothing at all", {}],
  ])("ends by itself if it %s", (_, does) => {
    const { past, states } = playedThrough("affair", botOf(does))
    expect(past.every(({ over }) => over)).toBe(true)
    expect(isStoryOver(AFFAIR_BEATS, "affair", past)).toBe(true)
    expect(past.length).toBeGreaterThanOrEqual(4)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })

  it("ends with all rooms taken, too", () => {
    const { past } = playedThrough("affair", botOf({ picks: 1 }), ROOMS)
    expect(isStoryOver(AFFAIR_BEATS, "affair", past)).toBe(true)
  })

  it("ends when one of two players drops out in the middle of a talk", () => {
    const players = { ann: world.desk, bob: world.desk }
    const bot = botOf({ picks: 0, gives: true, dropsOut: true })
    const { past, states } = playedThrough("affair", bot, [], players)
    expect(isStoryOver(AFFAIR_BEATS, "affair", past)).toBe(true)
    expect(states.some((state) => state.players[0].away)).toBe(true)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })
})
