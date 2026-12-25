import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NEW_INSPECTOR, nextRoomOf, sendInspector } from "@/src/sim/inspector"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Inspector } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf, until } from "./saturday"

const { inspector: rules, troubles } = CONFIG
const day = troubles.fromDay
const comesAt = day * DAY + 11 * HOUR
const latest = day * DAY + 19 * HOUR

const LOBBY = roomAt(world, world.desk)
const CLOSET = Object.keys(world.rooms).find((room) => world.rooms[room].can)!

/** An inn without guests, with nothing left to do, a moment before the inspector comes. */
const before = (changes: Partial<GameState> = {}): GameState => {
  const night = at(fridayNight(world), comesAt - 1)
  return {
    ...{ ...night, guests: [] },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    maid: { ...night.maid, day },
    // Out of everybody's way
    players: night.players.map((player) => ({
      ...player,
      place: world.rooms["manager-room"].markers.entrance,
    })),
    troubles: { random: 1, day, inspectorAt: comesAt },
    ...changes,
  }
}

const here = (state: GameState): Inspector => {
  if (!state.inspector) throw new Error("There is no inspector")
  return state.inspector
}
const isOver = ({ inspections }: GameState) => inspections.length > 0
const isGone = (state: GameState) => isOver(state) && !state.inspector

/** Every state from the start until they have gone. */
const inspected = (start: GameState) => until(world, start, isGone, { latest })

const mudAt = (id: string, { x, y }: { x: number; y: number }) => {
  const { width, height } = CONFIG.mudPatch
  return {
    ...{ id, width, height, work: 0 },
    ...{ x: x - width / 2, y: y - height / 2 },
  }
}
const IN_LOBBY = mudAt("mud-1", world.coffee!.beside)
const IN_CLOSET = mudAt("mud-2", world.rooms[CLOSET].markers.entrance)

describe("when the inspector comes", () => {
  it("is on some later days without other trouble, by day", () => {
    const days = [1, 2, 3, 4, 5, 6].flatMap((seed) => {
      let state = fridayNight(world, { seed })
      return Array.from({ length: 60 }, (_, i) => {
        const morning = at(state, (day + i) * DAY + CONFIG.newDay + 1)
        state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
        return state.troubles
      })
    })
    const all = days.filter(({ inspectorAt }) => inspectorAt !== undefined)
    const share = (100 * all.length) / days.length
    expect(share).toBeGreaterThan(troubles.inspector.percent * 0.6)
    expect(share).toBeLessThan(troubles.inspector.percent * 1.4)
    for (const { rain, mouseAt, inspectorAt, day } of all) {
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      const comes = inspectorAt! - day * DAY
      expect(comes).toBeGreaterThanOrEqual(troubles.inspector.comes.from)
      expect(comes).toBeLessThan(troubles.inspector.comes.to)
    }
  })

  it("is by the front door, at the time drawn for it, once", () => {
    const states = until(world, before(), (state) => !!state.inspector, {
      latest,
    })
    const came = states.at(-1)!
    expect(minutesOf(came)).toBeGreaterThanOrEqual(comesAt)
    expect(minutesOf(states.at(-2)!)).toBeLessThan(comesAt)
    expect(here(came).place).toEqual(world.wayOut)
    // One who is there is not sent a second time.
    expect(sendInspector(world, came)).toBe(came)
  })

  it("must be on the day it is drawn for, and with no other trouble", () => {
    const state = before()
    expect(stateOf(state, world)).toBe(state)
    for (const wrong of [
      { inspectorAt: comesAt + DAY },
      { mouseAt: comesAt },
      { rain: { from: comesAt, until: comesAt + 60 } },
    ]) {
      const troubles = { ...state.troubles, ...wrong }
      expect(stateOf({ ...state, troubles }, world)).toBeNull()
    }
  })
})

describe("the inspector's tour", () => {
  const states = inspected(before({ mud: [IN_LOBBY, IN_CLOSET] }))
  const seen = states.flatMap((state) =>
    state.inspector ? [roomAt(world, state.inspector.place)] : [],
  )

  it("goes through the lobby, the closet and some guest rooms, and out", () => {
    const first = (room: string) => seen.indexOf(room)
    expect(first(LOBBY)).toBeGreaterThan(-1)
    expect(first(CLOSET)).toBeGreaterThan(first(LOBBY))
    const rooms = Object.keys(world.guestRooms).filter((room) =>
      seen.includes(room),
    )
    expect(rooms).toHaveLength(rules.guestRooms)
    expect(seen.at(-1)).toBe(roomAt(world, world.wayOut!))
    const { doors } = states.at(-1)!
    expect(Object.values(doors).some(Boolean)).toBe(false)
  })

  it("is over well before the evening", () => {
    const took = minutesOf(states.at(-1)!) - comesAt
    expect(troubles.inspector.comes.to + took).toBeLessThan(18 * HOUR)
  })

  it("has them write down what they see, each thing once", () => {
    const [{ found }] = states.at(-1)!.inspections
    expect(found).toEqual({ mud: 2 })
    const lines = states.flatMap((state) => state.inspector?.says?.line ?? [])
    expect(lines).toContain("notesMud")
  })

  it("is one that a save keeps, wherever they are", () => {
    for (const state of states.filter((_, i) => i % 97 === 0)) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      if (!read.ok) throw new Error(read.problem)
      expect(read.state.inspections).toEqual(state.inspections)
      expect(read.state.inspector).toEqual(state.inspector)
    }
  })

  it("leaves out the room of a guest who is in, and one that is closed", () => {
    const start = before()
    const looking = {
      ...start,
      inspector: { ...NEW_INSPECTOR, place: world.desk, seen: [LOBBY, CLOSET] },
    }
    const first = nextRoomOf(world, looking, CONFIG)!
    expect(Object.keys(world.guestRooms)).toContain(first)
    const [guest] = fridayNight(world).guests
    const place = world.guestRooms[first].guestDestination
    const guests = [{ ...guest, room: first, place }]
    expect(nextRoomOf(world, { ...looking, guests }, CONFIG)).not.toBe(first)
    const closed = { ...looking, closedRooms: [first] }
    expect(nextRoomOf(world, closed, CONFIG)).not.toBe(first)
  })
})

describe("what the inspector sees", () => {
  const near = world.coffee!.beside
  const foundWith = (changes: Partial<GameState>) => {
    const states = inspected(before(changes))
    return states.at(-1)!.inspections[0].found
  }

  it("is nothing in a clean inn", () => {
    expect(foundWith({})).toEqual({})
  })

  it("is cobwebs, broken boards, a full bin and what lies about", () => {
    const state = before()
    const cup = { kind: "floor" as const, x: near.x, y: near.y }
    const found = foundWith({
      ...{ webs: {}, boards: {}, cups: { "cup-1": cup } },
      bins: Object.fromEntries(
        Object.keys(state.bins).map((each) => [each, CONFIG.binHolds]),
      ),
    })
    expect(found.litter).toBe(1)
    expect(found.bin).toBeGreaterThan(0)
    // Once in each room, however many there are
    const most = Object.keys(world.rooms).length
    expect(found.web).toBeGreaterThan(1)
    expect(found.web).toBeLessThan(most)
    expect(found.board).toBeGreaterThan(1)
    expect(found.board).toBeLessThan(most)
  })

  it("is a mouse that is about", () => {
    const [home] = Object.keys(before().mice)
    const mouse = { place: near, random: 1, sits: 100_000 }
    expect(foundWith({ mice: { [home]: mouse } }).mouse).toBe(1)
  })

  it("isn't what a player has in hand, or has cleaned in time", () => {
    expect(
      foundWith({ cups: { "cup-1": { kind: "carried", by: "ann" } } }),
    ).toEqual({})
  })
})

describe("what comes of it", () => {
  const finedFor = (changes: Partial<GameState>) => {
    const states = inspected(before(changes))
    return states.at(-1)!.inspections[0]
  }
  it("is a fine that grows with what was found, or none for next to nothing", () => {
    const clean = finedFor({})
    const some = finedFor({ mud: [IN_LOBBY, IN_CLOSET] })
    const three = [
      IN_LOBBY,
      IN_CLOSET,
      { ...IN_LOBBY, id: "mud-3", x: IN_LOBBY.x - 3200 },
    ]
    const more = finedFor({ mud: three })
    expect(clean.fine).toBe(0)
    expect(some.fine).toBeGreaterThan(0)
    expect(more.fine).toBeGreaterThan(some.fine)
    expect(clean.day).toBe(day)
  })
})
