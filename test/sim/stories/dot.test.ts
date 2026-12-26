import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { takeCall } from "@/src/sim/phone"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { pinnedIn } from "@/src/sim/stories/board"
import { HINTS, nextBeatOf } from "@/src/sim/stories/hints"
import { BEAT_IDS, type DeedId } from "@/src/sim/stories/memory"
import type { StoryStep } from "@/src/sim/stories/story"
import { turnAtDesk } from "@/src/sim/ways"
import { at, DAY, HOUR } from "../saturday"
import { staffBegun } from "./staffPlaying"
import {
  answered,
  beatIn,
  begun,
  castIn,
  innAt,
  namedIn,
  playedFor,
  playedUntil,
  settledIn,
  talkedTo,
} from "./playing"

const TODAY = 9
const lineOf = ({ players }: GameState) => players[0].talk?.line
/** The first player on the phone with who rings. */
const onPhone = (state: GameState) => {
  const rings = playedUntil(state, ({ phone }) => !!phone.rings, 8 * HOUR)
  return takeCall(rings, rings.players[0].id, rings.step)
}
const { dot } = CONFIG.stories
const isRight = (state: GameState) => expect(stateOf(state, world)).toBe(state)
const rich = (state: GameState): GameState => ({ ...state, takenBefore: 1e4 })
const leans = (state: GameState) =>
  playedUntil(state, (now) => castIn(now, "dot")?.does === "asks", 90)
const asked = (state: GameState) => talkedTo(state, castIn(state, "dot")!)
const isGone = (state: GameState) =>
  playedUntil(state, (now) => !castIn(now, "dot"), 4 * HOUR)

describe("what Dot Marsh asks", () => {
  const hat = leans(begun("dot-1", { past: [["affair-1"]] }))

  it("is who the man in the hat was, or somebody else if there was none", () => {
    expect(lineOf(asked(hat))).toBe("dotAsksOfHat")
    isRight(hat)
    expect(lineOf(asked(leans(begun("dot-1"))))).toBe("dotAsksOfOther")
  })

  it("gets around: his wife has been told by the time she phones", () => {
    const told = answered(asked(hat), "tellDot")
    expect(beatIn(told, "dot-1")!.did).toEqual(["dotTold"])
    isRight(isGone(told))
    const quiet = answered(asked(hat), "noGuestTalk")
    expect(beatIn(quiet, "dot-1")!.did).toEqual([])
    const phones = (...did: DeedId[]) =>
      answered(
        onPhone(begun("affair-2", { past: [["affair-1"], ["dot-1", ...did]] })),
        "nobodyByThatName",
      )
    expect(beatIn(phones("dotTold"), "affair-2")!.did).toEqual(["told"])
    expect(beatIn(phones(), "affair-2")!.did).toEqual(["lied"])
    // What she was told before there was a man in a hat was about somebody else.
    const other = begun("affair-2", {
      past: [["dot-1", "dotTold"], ["affair-1"]],
    })
    const lied = answered(onPhone(other), "nobodyByThatName")
    expect(beatIn(lied, "affair-2")!.did).toEqual(["lied"])
  })

  it("is out of the way of who wants to check out", () => {
    const { x, y } = castIn(hat, "dot")!.place
    for (const spot of [world.desk, turnAtDesk(world)!]) {
      const far = Math.hypot(x - spot.x, y - spot.y)
      expect(far).toBeGreaterThan(CONFIG.unitsPerTile)
    }
  })
})

describe("the mornings on which she comes in", () => {
  /** Shortly before somebody leaves the desk, on a day after her first visit. */
  const leaving = (day: number, ...more: StoryStep[]): GameState => {
    const state = innAt(9 * HOUR, {
      ...{ day, rooms: ["room-1"], past: [["dot-1"], ...more] },
    })
    const [guest] = state.guests
    const { doing: _, ...rest } = guest
    void _
    const goes = {
      ...rest,
      room: null,
      plan: "leave",
      place: world.desk,
    } as const
    return {
      ...state,
      guests: [goes],
      keys: { ...state.keys, "room-1": "rack" },
    }
  }
  const comes = (state: GameState) => castIn(playedFor(state, 0.2), "dot")
  const days = Array.from({ length: 14 }, (_, i) => TODAY + i)

  it("are some of those on which a guest leaves", () => {
    const came = days.filter((day) => comes(leaving(day)))
    expect(came.length).toBeGreaterThan(2)
    expect(came.length).toBeLessThan(days.length - 2)
    const [day] = came
    expect(comes({ ...leaving(day), guests: [] })).toBeUndefined()
  })

  it("are none for a week if nobody helped her, nor once she drives no more", () => {
    // Her taxi broke down some days ago.
    const soon = (...did: DeedId[]) =>
      days.filter((day) => comes(leaving(day, ["dot-2", ...did])))
    expect(soon("lent").length).toBeGreaterThan(0)
    expect(soon()).toEqual([])
    const last = days.filter((day) => comes(leaving(day, ["dot-4"])))
    expect(last).toEqual([])
  })

  it("have her tell of what comes next, if anything does", () => {
    const day = days.find((each) => comes(leaving(each, ["ida-1"])))!
    const state = leans(leaving(day, ["ida-1"]))
    const next = nextBeatOf(world, state, CONFIG)!
    expect(lineOf(asked(state))).toBe(HINTS[next])
    isRight(state)
    isRight(isGone(state))
    // She doesn't come in twice on a morning, nor after a game is read back.
    expect(state.stories!.dotOn).toBe(day)
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  })

  it("have a hint for each beat, none of them twice", () => {
    const hints = BEAT_IDS.map((id) => HINTS[id])
    expect(new Set(hints).size).toBe(BEAT_IDS.length)
  })
})

describe("the day on which her taxi breaks down", () => {
  const start = rich(begun("dot-2", { past: [["dot-1"]], rooms: ["room-1"] }))
  const there = leans(start)
  /** Somebody who is about to pay, and what they mind. */
  const checksOut = (state: GameState) => {
    const guests = state.guests.map((guest) => ({
      ...guest,
      ...{ plan: "checkOut" as const, place: world.desk },
    }))
    const now = playedFor({ ...state, guests }, 0.1)
    return reasonsOf(now.guests[0], CONFIG)
  }

  it("makes who checks out late, until it is seen to", () => {
    expect(checksOut(there)).toContain("noTaxi")
    const lent = answered(asked(there), "lendMoney")
    expect(checksOut(lent)).not.toContain("noTaxi")
  })

  it("costs what is lent for it", () => {
    const lent = answered(asked(there), "lendMoney")
    expect(moneyOf(lent)).toBe(moneyOf(there) - dot.repair)
    expect(beatIn(lent, "dot-2")!.did).toEqual(["lent"])
    isRight(lent)
  })

  it("offers only what there is: money, and Lyle if he is in", () => {
    const poor = playedFor({ ...there, takenBefore: 0 }, 0.1)
    expect(lineOf(asked(poor))).toBe("dotIsBrokePoor")
    expect(lineOf(asked(there))).toBe("dotIsBroke")
    const start = staffBegun("dot-2", { past: [["dot-1"]] })
    const lyle = asked(leans(rich(start)))
    expect(lineOf(lyle)).toBe("dotIsBrokeLyle")
    const mends = answered(lyle, "lyleCanLook")
    expect(beatIn(mends, "dot-2")!.did).toEqual(["lyleMends"])
    const later = playedFor(mends, 60)
    expect(later.handyman!.here!.busy).toBeUndefined()
    isRight(later)
  })

  it("ends by itself if nobody says a word", () => {
    const gone = isGone(there)
    expect(beatIn(gone, "dot-2")!.did).toEqual([])
    isRight(gone)
  })
})

describe("how she pays that back", () => {
  const pays = (...did: DeedId[]) =>
    leans(begun("dot-3", { past: [["dot-1"], ["dot-2", ...did]] }))

  it("is with money, and a guest who had booked elsewhere", () => {
    const before = begun("dot-3", { past: [["dot-1"], ["dot-2", "lent"]] })
    const lent = pays("lent")
    expect(moneyOf(lent)).toBe(moneyOf(before) + dot.repair)
    expect(namedIn(lent, "dotsFare")).toBeDefined()
    expect(moneyOf(pays("lyleMends"))).toBe(moneyOf(before))
    isRight(lent)
  })

  it("is with one whom no other inn would have, if nobody helped her", () => {
    expect(namedIn(pays(), "dotsOther")).toBeDefined()
  })
})

describe("her last ride", () => {
  const past = (...did: DeedId[]) =>
    [["dot-1"], ["dot-2", ...did], ["dot-3"]] as const
  const stays = (...did: DeedId[]) => {
    const come = playedUntil(
      begun("dot-4", { past: past(...did) }),
      (state) => namedIn(state, "dotGuest")?.plan === "wait",
      60,
    )
    return playedFor(settledIn(come, "dotGuest", "room-1", dot.asks - 1), 1.1)
  }
  const says = (state: GameState, choice: "onTheHouse" | "usualPrice") =>
    answered(talkedTo(state, namedIn(state, "dotGuest")!), choice)
  const later = (state: GameState, days: number) =>
    at({ ...state, guests: [] }, (TODAY + days) * DAY + dot.fares.comes - 1)
  const over = (state: GameState) =>
    playedFor(
      at({ ...state, guests: [], luggage: {} }, (TODAY + 1) * DAY + 13 * HOUR),
      0.2,
    )

  it("is free if players say so", () => {
    const free = says(stays("lent"), "onTheHouse")
    expect(namedIn(free, "dotFree")).toBeDefined()
    expect(beatIn(free, "dot-4")!.did).toEqual(["onTheHouse"])
    isRight(free)
    expect(beatIn(says(stays("lent"), "usualPrice"), "dot-4")!.did).toEqual([])
  })

  it("leaves her sign, and a guest more each week, if she was helped as well", () => {
    const done = over(says(stays("lent"), "onTheHouse"))
    expect(pinnedIn(done, CONFIG).map(({ kind }) => kind)).toEqual(["taxi"])
    const comes = (state: GameState, days: number) =>
      namedIn(playedFor(later(state, days), 1.2), "dotsFare")
    expect(comes(done, dot.fares.every)).toBeDefined()
    expect(comes(done, dot.fares.every - 1)).toBeUndefined()
    for (const other of [
      over(says(stays(), "onTheHouse")),
      over(says(stays("lent"), "usualPrice")),
    ]) {
      expect(pinnedIn(other, CONFIG)).toEqual([])
      expect(comes(other, dot.fares.every)).toBeUndefined()
    }
  })
})
