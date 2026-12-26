import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type NamedId } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import type { BeatId, DeedId } from "@/src/sim/stories/memory"
import { innAt, namedIn, playedFor } from "./playing"

/*
 * Who still comes once the affair is over: by the days since its last beat, which is the day
 * that they are counted from.
 */

const { regulars } = CONFIG.stories.affair.after
type Past = readonly (readonly [BeatId, ...DeedId[]])[]
const upTo = (ending: DeedId, ...more: Past): Past => [
  ...([["affair-1"], ["affair-2", "lied"], ["affair-3", ending]] as const),
  ...more,
]
const SECRET = upTo("secret", ["affair-4-secret", "kept"])
const LIED = [...SECRET, ["affair-5-secret", "lied"]] as const
const TOLD = upTo("told", ["affair-4-told"], ["affair-5-told"])
const COLLIDED = upTo("collided", ["affair-4-collided"], ["affair-5-collided"])

/** Right before they come, so many days after the last beat. */
const daysAfter = (past: Past, days: number, change?: Partial<GameState>) => {
  const day = 20
  const inn = innAt(regulars.comes - 1, { past, day })
  const { beats } = inn.stories!
  const later = day - days - beats.at(-1)!.day
  const stories = {
    beats: beats.map((beat) => ({
      ...beat,
      day: Math.max(beat.day + later, 0),
    })),
  }
  return { ...inn, stories, ...change }
}
const comes = (state: GameState): readonly NamedId[] => {
  const after = playedFor(state, 1.3)
  expect(stateOf(after, world)).toBe(after)
  return after.guests.flatMap(({ named }) => named ?? [])
}
const { every, biancaAfter } = regulars

describe("a regular", () => {
  it.each([
    ["he, for whom the inn has lied", LIED, "gordonRegular"],
    ["she, on business", TOLD, "helenRegular"],
  ] as const)("is %s", (_, past, who) => {
    expect(comes(daysAfter(past, every))).toEqual([who])
    expect(comes(daysAfter(past, 2 * every))).toContain(who)
    expect(comes(daysAfter(past, every - 1))).not.toContain(who)
  })

  it("is neither once they have driven home", () => {
    // It is only Bianca, who hasn't been yet: see below.
    expect(comes(daysAfter(COLLIDED, every))).toEqual(["bianca"])
  })

  it("doesn't come while the story goes on", () => {
    expect(comes(daysAfter(SECRET, every))).toEqual([])
  })
})

describe("Bianca as a guest", () => {
  it("comes once, whichever way it went", () => {
    for (const past of [LIED, TOLD, COLLIDED]) {
      const before = daysAfter(past, biancaAfter)
      expect(comes(before)).toEqual(["bianca"])
      const { arrivals } = playedFor(before, 1.3)
      const next = daysAfter(past, biancaAfter + 1)
      const again = {
        ...next,
        arrivals: { ...next.arrivals, met: arrivals.met },
      }
      expect(comes(again)).toEqual([])
    }
  })

  it("comes a day later if there was no room for her", () => {
    const rooms = Object.keys(world.guestRooms)
    const start = daysAfter(TOLD, biancaAfter)
    const closed = { ...start, closedRooms: rooms }
    expect(playedFor(closed, 1.3).guests).toEqual([])
    expect(comes(daysAfter(TOLD, biancaAfter + 1))).toEqual(["bianca"])
  })

  it("needs nine hours", () => {
    const { alarm, checksOut } = namedIn(
      playedFor(daysAfter(TOLD, biancaAfter), 1.3),
      "bianca",
    )!
    expect(alarm! - checksOut * 24 * 60).toBe(regulars.biancaWakes)
  })
})
