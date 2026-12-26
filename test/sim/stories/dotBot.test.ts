import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { innWorld as world } from "@/src/sim/rooms"
import { botOf, playedThrough, type Bot } from "./bot"

const ROOMS = Object.keys(world.guestRooms)
const near = {
  ann: world.desk,
  bob: world.guestRooms[ROOMS[0]].guestDestination,
}
const ALL = ["dot-1", "dot-2", "dot-3", "dot-4"] as const

describe("the story of Dot Marsh, played through by a bot", () => {
  it.each<[string, Bot, readonly string[], typeof near | undefined]>([
    ["does nothing at all", {}, ROOMS, undefined],
    ["gives no answers", { gives: true }, ROOMS, undefined],
    ["gives the first ones", { gives: true, picks: 0 }, ROOMS, near],
    ["gives the second ones", { gives: true, picks: 1 }, ROOMS, near],
    ["gives the last ones", { gives: true, picks: -1 }, ROOMS, near],
    ["drops out", { gives: true, picks: 0, dropsOut: true }, ROOMS, near],
    ["has one room", { gives: true, picks: 0 }, ROOMS.slice(0, 1), undefined],
  ])("ends by itself if it %s", (_, bot, rooms, players) => {
    const { past, states } = playedThrough("dot", botOf(bot), rooms, players)
    expect(past.map(({ beat }) => beat)).toEqual(ALL)
    expect(past.every(({ over }) => over)).toBe(true)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    expect(states.at(-1)!.stories?.cast).toBeUndefined()
  })
})
