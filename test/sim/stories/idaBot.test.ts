import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { innWorld as world } from "@/src/sim/rooms"
import type { BeatId } from "@/src/sim/stories/memory"
import { botOf, playedThrough, type Bot } from "./bot"

const ROOMS = Object.keys(world.guestRooms)
const VISITS = ["ida-1", "ida-2", "ida-3"] as const
const near = {
  ann: world.desk,
  bob: world.guestRooms[ROOMS[0]].guestDestination,
}

describe("the story of Ida Thripp, played through by a bot", () => {
  it.each<[string, Bot, readonly string[], typeof near | undefined]>([
    ["does nothing at all", {}, ROOMS, undefined],
    ["gives no answers", { gives: true }, ROOMS, undefined],
    ["gives the first ones", { gives: true, picks: 0 }, ROOMS, near],
    ["gives the last ones", { gives: true, picks: -1 }, ROOMS, near],
    ["drops out", { gives: true, picks: 0, dropsOut: true }, ROOMS, near],
    ["has one room", { gives: true, picks: 0 }, ROOMS.slice(0, 1), undefined],
  ])("ends by itself if it %s", (_, bot, rooms, players) => {
    const { past, states } = playedThrough("ida", botOf(bot), rooms, players)
    expect(past.map(({ beat, over }) => [beat, over])).toEqual(
      VISITS.map((id) => [id, true]),
    )
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })

  const ways = VISITS.flatMap((finds) =>
    (
      [
        [finds, "shut", 0, undefined],
        [finds, "without the money", 1, "money"],
        [finds, "without the letter", -1, "letter"],
      ] as const
    ).map((way): [BeatId, string, number, string | undefined] => [...way]),
  )
  it.each(ways)(
    "has her off by noon with what is found in %s, %s",
    (finds, _, opens, lacks) => {
      const bot = botOf({ gives: true, picks: 0, opens, finds })
      const { states } = playedThrough("ida", bot, ROOMS)
      for (const state of states) expect(stateOf(state, world)).toBe(state)
      const left = states.filter(({ stories }) =>
        stories?.beats.some(({ beat, over }) => beat === finds && over),
      )
      const [after] = left.filter(
        ({ stories }) => stories?.ida?.case === "hers",
      )
      expect(after.stories?.ida?.lacks).toBe(lacks)
      expect(after.stories?.cast).toBeUndefined()
      expect(after.keepsakes).toEqual({})
    },
  )
})
