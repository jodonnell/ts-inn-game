import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { laterDay } from "@/src/sim/laterDay"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { CLUE_OF, lockIn } from "@/src/sim/lockedIn"
import { keyOfMark } from "@/src/sim/oldKeys"
import { isSaidBy } from "@/src/sim/speech"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { stepTrouble, withAsked } from "@/src/sim/troubles"
import { placeOf, roomAt, type Place } from "@/src/sim/world"
import { guestIn, morning, NEVER, ROOM, untilSo } from "./downstairs"
import { at, DAY, HOUR, minutesOf, until } from "./saturday"
import { PRESS } from "./states"

const { lockedIn: rules } = CONFIG
const BATHROOM = world.guestRooms[ROOM].bathroom!
const DOOR = world.rooms[ROOM].doors.find(({ to }) => to.room === BATHROOM)!
/** In front of that door, in the guest's room. */
const AT_DOOR = placeOf(
  world.rooms,
  world.rooms[BATHROOM].doors.find(({ to }) => to.room === ROOM)!.to,
)

/** A later morning, on which nothing else goes wrong. */
const quiet = (options: Parameters<typeof morning>[0] = {}): GameState => {
  const day = 2
  const state = morning({ minutes: day * DAY + 10 * HOUR, ...options })
  return {
    ...state,
    // As if all of them had been drawn for the day already
    phone: { ...state.phone, day },
    arrivals: { day, came: 0, due: [] },
    troubles: { random: 1, day, due: [], seen: [] },
  }
}
const locked = (options: Parameters<typeof morning>[0] = {}) =>
  lockIn(world, quiet(options), CONFIG)

/** The state with Ann there. */
const withAnnAt = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((player) =>
    player.id === "ann" ? { ...player, place } : player,
  ),
})

const isFree = ({ lockedIn }: GameState) => lockedIn === null

describe("a guest who is locked in", () => {
  it("is in their bathroom, behind a door that nobody can open", () => {
    const start = withAnnAt(locked(), AT_DOOR)
    expect(start.lockedIn).toMatchObject({
      ...{ guest: guestIn(start).id, door: DOOR.id, since: start.step },
    })
    expect(roomAt(world, guestIn(start).place)).toBe(BATHROOM)
    const after = tick(world, start, { ann: PRESS }, NEVER)
    expect(after.doors[DOOR.id]).toBe(false)
    expect(guestIn(after).plan).toBe("stuck")
    expect(guestIn(after).place).toEqual(guestIn(start).place)
    // They still have their room, and will pay for it.
    expect(stayOf(guestIn(after))).not.toBeNull()
  })

  it("is one who is up in their room, alone and unseen, and not about to leave", () => {
    const nobody = (options: Parameters<typeof morning>[0]) =>
      expect(locked(options).lockedIn).toBeNull()
    nobody({ rooms: [] })
    nobody({ change: { checksOut: 2 } })
    nobody({ change: { plan: "out", place: world.wayOut! } })
    nobody({ players: { ann: world.guestRooms[ROOM].interiorEntrance } })
  })

  it("never has Sally in there with them, nor a player whose window is gone", () => {
    const { interiorEntrance } = world.guestRooms[ROOM]
    const start = quiet()
    const maid = { ...start.maid, here: { place: interiorEntrance } }
    expect(lockIn(world, { ...start, maid }, CONFIG).lockedIn).toBeNull()
    const there = withAnnAt(start, interiorEntrance)
    const players = there.players.map((player) => ({
      ...{ ...player, away: true as const },
    }))
    expect(lockIn(world, { ...there, players }, CONFIG).lockedIn).toBeNull()
  })

  it("is never the one whose friends are in the lobby to surprise them", () => {
    const start = quiet()
    const { guest } = locked().lockedIn!
    const party = { guest, since: start.step, friends: [] }
    expect(lockIn(world, { ...start, party }, CONFIG).lockedIn).toBeNull()
  })

  it("is out in the end, as the door gives way, and goes back to bed", () => {
    const states = untilSo(...([locked(), isFree, NEVER] as const))
    const free = states.at(-1)!
    const lasted = minutesOf(free) - minutesOf(states[0])
    expect(lasted).toBeCloseTo(rules.givesWayAfter, 0)
    expect(free.doors[DOOR.id]).toBe(true)
    const back = untilSo(
      free,
      (state) => guestIn(state).doing === "reading",
      NEVER,
    )
    expect(roomAt(world, guestIn(back.at(-1)!).place)).toBe(ROOM)
  })

  it("is kept by a save, and must be behind that door", () => {
    const start = locked()
    expect(stateOf(start, world)).toBe(start)
    expect(readSave(writeSave(start))).toEqual({ ok: true, state: start })
    const { lockedIn } = start
    for (const wrong of [
      { ...start, lockedIn: null },
      { ...start, lockedIn: { ...lockedIn!, guest: "nobody" } },
      { ...start, lockedIn: { ...lockedIn!, since: start.step + 1 } },
      { ...start, lockedIn: { ...lockedIn!, door: "no-door" } },
      { ...start, doors: { ...start.doors, [DOOR.id]: true } },
    ])
      expect(stateOf(wrong, world)).toBeNull()
  })
})

describe("what somebody who is locked in makes of it", () => {
  /** All that they say in there, with nobody near. */
  const states = untilSo(locked(), isFree, NEVER)
  const said = states.flatMap((state, i) => {
    const { says } = guestIn(state)
    const before = states[i - 1] && guestIn(states[i - 1]).says
    return says && says !== before ? [says] : []
  })
  const inThere = said.slice(0, -1)

  it("is heard all over the inn, and tells what is on the lock", () => {
    for (const { line } of inThere)
      expect(DIALOGUE[line].isShouted).toBe("everywhere")
    const { mark } = states[0].lockedIn!
    const [, second] = inThere
    expect(second.line).toBe(CLUE_OF[mark])
    for (const [i, { line, since }] of inThere.entries())
      if (i > 0) {
        const last = inThere[i - 1]
        expect(line).not.toBe(last.line)
        expect(isSaidBy(last, since, CONFIG)).toBe(true)
      }
  })

  it("gets worse, and comes more often", () => {
    const third = inThere.length / 3
    const early = inThere.slice(0, third).map(({ line }) => line)
    const late = inThere.slice(-third).map(({ line }) => line)
    const clue = CLUE_OF[states[0].lockedIn!.mark]
    expect(
      late.filter((line) => early.includes(line) && line !== clue),
    ).toEqual([])
    const lastsOf = (some: typeof inThere) =>
      (some.at(-1)!.since - some[0].since) / (some.length - 1)
    expect(lastsOf(inThere.slice(-4))).toBeLessThan(
      lastsOf(inThere.slice(0, 4)),
    )
  })

  it("ends with a word on the door, and then they are quiet", () => {
    expect(said.at(-1)!.line).toBe("doorGaveWay")
    const later = untilSo(
      states.at(-1)!,
      (state) => guestIn(state).says?.line !== "doorGaveWay",
      NEVER,
    )
    expect(guestIn(later.at(-1)!).says).toBeUndefined()
  })

  /** Their stay once somebody with the right key has opened after so many minutes. */
  const freedAfter = (minutes: number) => {
    const now = states[stepsIn(minutes, CONFIG)]
    const id = keyOfMark(now.lockedIn!.mark)
    const ready = {
      ...withAnnAt(now, AT_DOOR),
      oldKeys: { ...now.oldKeys, [id]: { kind: "carried", by: "ann" } },
    } as const
    return guestIn(tick(world, ready, { ann: PRESS }, NEVER))
  }

  it("is happy if they are out soon, and unhappy if it takes long", () => {
    const { ready, letOutSoon, stuckLong } = CONFIG.stars
    const soon = freedAfter(rules.soonWithin - 5)
    expect(stayOf(soon)).toEqual({
      ...{ stars: ready + letOutSoon, reasons: ["letOutSoon"] },
    })
    expect(soon.says?.line).toBe("outSoon")
    const fair = freedAfter(rules.soonWithin + 5)
    expect(stayOf(fair)).toEqual({ stars: ready, reasons: [] })
    expect(fair.says?.line).toBe("outAtLast")
    const long = freedAfter(rules.costsAfter + 5)
    expect(stayOf(long)).toEqual({
      ...{ stars: ready + stuckLong, reasons: ["stuckLong"] },
    })
    expect(stayOf(guestIn(states.at(-1)!))?.reasons).toEqual(["stuckLong"])
  })

  it("minds nobody who comes in to see for a while after that", () => {
    const free = states.at(-1)!
    const outside = tick(
      ...([world, withAnnAt(free, world.playerStarts[0]), {}, NEVER] as const),
    )
    const settled = untilSo(
      outside,
      (state) => guestIn(state).plan === "stay",
      NEVER,
    ).at(-1)!
    const { interiorEntrance } = world.guestRooms[ROOM]
    const met = tick(world, withAnnAt(settled, interiorEntrance), {}, NEVER)
    expect(guestIn(met).disturbed).toBeUndefined()
  })
})

describe("the days on which somebody is locked in", () => {
  const { atLatest } = CONFIG.troubles.lockedIn
  const day = 2
  const stuckAt = day * DAY + 10 * HOUR
  /** The state with it to happen now, on a day it has been drawn for. */
  const due = (state: GameState): GameState => ({
    ...state,
    // Who isn't just about to get up
    guests: state.guests.map((guest) => ({
      ...{ ...guest, busyUntil: stuckAt + HOUR },
    })),
    troubles: { ...state.troubles, stuckAt },
  })
  it("begin with it by their entry in the list, by day", () => {
    const { comes } = LATER_EVENTS.find(({ id }) => id === "locked-in")!
    if (!("to" in comes)) throw new Error("It comes by itself")
    expect(comes.to).toBeLessThan(atLatest)
    const asked = withAsked(quiet(), "locked-in", day, CONFIG)
    const [{ at: begins }] = asked.troubles.due
    const state = stepTrouble(world, at(asked, begins), CONFIG)
    expect(state.troubles.stuckAt).toBeGreaterThanOrEqual(begins)
    expect(stateOf(state, world)).toBe(state)
  })

  it("leave the random numbers of other days as they are", () => {
    const { troubles } = locked()
    expect(troubles).toEqual(quiet().troubles)
  })

  it("can be tried out from shortly before", () => {
    const event = "locked-in"
    const start = laterDay(world, { seed: 1, players: ["ann"], event })
    expect(start.lockedIn).toBeNull()
    const latest = minutesOf(start) + 2 * HOUR
    const isLocked = ({ lockedIn }: GameState) => lockedIn !== null
    const after = until(world, start, isLocked, { latest }).at(-1)!
    expect(stateOf(after, world)).toBe(after)
  })

  it("have it happen once", () => {
    const start = due(quiet())
    expect(stateOf(start, world)).toBe(start)
    const locks = tick(world, start, {}, NEVER)
    expect(locks.lockedIn).not.toBeNull()
    expect(locks.troubles.stuckAt).toBeUndefined()
  })

  it("wait for somebody it can happen to, but not into the night", () => {
    const { interiorEntrance } = world.guestRooms[ROOM]
    const [away] = world.playerStarts
    const seen = tick(
      ...([world, withAnnAt(due(quiet()), interiorEntrance)] as const),
      ...([{}, NEVER] as const),
    )
    expect(seen.lockedIn).toBeNull()
    expect(
      tick(world, withAnnAt(seen, away), {}, NEVER).lockedIn,
    ).not.toBeNull()
    const late = at(due(quiet()), day * DAY + atLatest)
    expect(tick(world, late, {}, NEVER).lockedIn).toBeNull()
  })

  it("must be right in a save", () => {
    const start = due(quiet())
    for (const wrong of [{ stuckAt: stuckAt + DAY }, { stuckAt: "soon" }]) {
      const troubles = { ...start.troubles, ...wrong }
      expect(stateOf({ ...start, troubles }, world)).toBeNull()
    }
  })
})
