import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { innWorld as world } from "@/src/sim/rooms"
import { isStoryOver } from "@/src/sim/stories/beats"
import type { PastBeat } from "@/src/sim/stories/memory"
import { OSTRANDERS_BEATS } from "@/src/sim/stories/ostranders"
import { botOf, playedThrough, type Bot } from "./bot"

const ALONE = { ann: world.desk }
/** Their first visit, of which the story makes only a note. */
const FIRST: readonly PastBeat[] = [
  { beat: "ostranders-0", day: 1, did: [], over: true },
]
const through = (
  does: Bot,
  rooms: readonly string[] = [],
  players: Parameters<typeof playedThrough>[3] = ALONE,
) => playedThrough("ostranders", botOf(does), rooms, players, FIRST)

describe("the story of the Ostranders, played through by a bot", () => {
  it.each([
    ["gives the first answer to everything", { picks: 0, gives: true }],
    ["gives the second answer", { picks: 1, gives: true }],
    ["gives the last answer", { picks: -1, gives: true }],
    ["gives them rooms, and says nothing", { gives: true }],
    ["does nothing at all", {}],
  ])("ends by itself if it %s", (_, does) => {
    const { past, states } = through(does)
    expect(past.every(({ over }) => over)).toBe(true)
    expect(isStoryOver(OSTRANDERS_BEATS, "ostranders", past)).toBe(true)
    expect(past.map(({ beat }) => beat)).toHaveLength(5)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })

  it("ends when one of two players drops out in the middle of a talk", () => {
    const players = { ann: world.desk, bob: world.desk }
    const bot = { picks: 0, gives: true, dropsOut: true }
    const { past, states } = through(bot, [], players)
    expect(isStoryOver(OSTRANDERS_BEATS, "ostranders", past)).toBe(true)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })

  it.each(["marry", "friends", "strangers"] as const)(
    "has its last beat end by itself once they %s",
    (how) => {
      const before: readonly PastBeat[] = [
        ...FIRST,
        { beat: "ostranders-1", day: 3, did: [], over: true },
        { beat: "ostranders-2", day: 5, did: [], over: true },
        { beat: "ostranders-3", day: 7, did: [how], over: true },
      ]
      const { past, states } = playedThrough(
        ...(["ostranders", botOf({ picks: 0, gives: true })] as const),
        ...([[], ALONE, before] as const),
      )
      expect(past.at(-1)).toMatchObject({
        ...{ beat: `ostranders-4-${how}`, over: true },
      })
      for (const state of states) expect(stateOf(state, world)).toBe(state)
    },
  )
})
