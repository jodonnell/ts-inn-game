import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedOf, wayToBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepCat } from "@/src/sim/cat"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isFullyClean, wrongIn } from "@/src/sim/faults"
import type { Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isReadyToGive } from "@/src/sim/freeRooms"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { toDoFor } from "@/src/sim/toDo"
import type { Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { passing } from "./passerBy"
import { emptyInn } from "./sallysDay"
import { HOUR, minutesOf } from "./saturday"
import { PRESS } from "./states"

/*
 * The cat, which sleeps on beds that are made: see cat.ts.
 */

const { naps, prowls } = CONFIG.innShop.cat
const ROOMS = Object.keys(world.guestRooms)
const ROOM = "room-3"
const BED = bedOf(world, ROOM)!.id
const FAR = world.desk
const day = 1

/** In the evening, with Ann somewhere, and the cat as they say. */
const evening = (
  cat?: Partial<NonNullable<GameState["cat"]>>,
  place: Place = FAR,
): GameState => {
  const start = emptyInn(day, 19 * HOUR)
  const until = Math.floor(minutesOf(start)) + naps.from
  return {
    ...{ ...start, innOwns: ["cat"], players: [{ id: "ann", place }] },
    maid: { ...start.maid, day },
    phone: { ...start.phone, day, calls: [] },
    ...(cat && { cat: { random: 1, until, ...cat } }),
  }
}
const step = (state: GameState, inputs: Inputs = {}) => {
  const next = frozenTick(world, state, inputs)
  expect(stateOf(next, world)).toBe(next)
  return next
}
/** Until this is so, or for so many minutes. */
const until = (
  start: GameState,
  minutes: number,
  isSo: (state: GameState) => boolean = () => false,
) => {
  let state = start
  for (let i = 0; i < stepsIn(minutes, CONFIG) && !isSo(state); i += 1)
    state = step(state)
  return state
}
const beside = (room: string) =>
  wayToBed(
    ...([world, evening().doors, room] as const),
    world.guestRooms[room].interiorEntrance,
    CONFIG,
  )!.beside

describe("the cat", () => {
  it("finds a bed that is made, sleeps there, and gets up by itself", () => {
    const start = evening()
    expect(step(start).cat).toBeDefined()
    const asleep = until(start, prowls.to + 1, ({ cat }) => Boolean(cat?.on))
    const beds = ROOMS.map((room) => bedOf(world, room)!.id)
    expect(beds).toContain(asleep.cat?.on)
    const up = until(asleep, naps.to + 1, ({ cat }) => !cat?.on)
    expect(up.cat).not.toHaveProperty("on")
  })

  it("isn't there before the inn has bought it", () => {
    const none = until({ ...evening(), innOwns: [] }, prowls.to)
    expect(none).not.toHaveProperty("cat")
  })

  it("sleeps on no bed that isn't made, nor in a room that somebody is in", () => {
    const start = evening({ until: 0 })
    const others = ROOMS.filter((room) => room !== ROOM)
    const unmade = Object.fromEntries(
      others.map((room) => [bedOf(world, room)!.id, { done: false, work: 0 }]),
    )
    const only = { ...start, fixtures: { ...start.fixtures, ...unmade } }
    expect(step(only).cat?.on).toBe(BED)
    const inside = world.guestRooms[ROOM].interiorEntrance
    const seen = { ...only, players: [{ id: "ann", place: inside }] }
    expect(step(seen).cat?.on).toBeUndefined()
    const lyle = { hired: [], random: 1, day, here: { place: inside } }
    expect(stepCat(world, only, CONFIG).cat?.on).toBe(BED)
    const worked = { ...only, handyman: lyle }
    expect(stepCat(world, worked, CONFIG).cat?.on).toBeUndefined()
    const closed = { ...only, closedRooms: [ROOM] }
    expect(frozenTick(world, closed).cat?.on).toBeUndefined()
  })

  it("keeps the room from being ready, though the bed is made", () => {
    const [free, taken] = [evening({}), evening({ on: BED })]
    expect(wrongIn(world, free, ROOM)).toBeNull()
    expect(wrongIn(world, taken, ROOM)).toBe("bed")
    expect(isFullyClean(world, taken, ROOM)).toBe(false)
    const first = bedOf(world, ROOMS[0])!.id
    expect(isReadyToGive(world, evening({ on: first }), ROOMS[0])).toBe(false)
    // And that is to be seen for who is in there.
    const there = evening({ on: BED }, beside(ROOM))
    expect(toDoFor(world, there, there.players[0], CONFIG).things).toEqual([
      { kind: "bed", id: BED },
    ])
  })

  it("is shooed off with a press beside the bed, and stays away for a while", () => {
    const there = evening({ on: BED }, beside(ROOM))
    const tapOf = (state: GameState) =>
      interactionsOf(world, state, state.players[0], CONFIG).tap
    expect(tapOf(there)).toEqual({ kind: "shoo", bed: BED })
    expect(tapOf(evening({}, beside(ROOM)))?.kind).not.toBe("shoo")
    const gone = step(there, { ann: PRESS })
    expect(gone.cat).not.toHaveProperty("on")
    expect(gone.cat!.until - minutesOf(gone)).toBeGreaterThan(prowls.from - 2)
    expect(wrongIn(world, gone, ROOM)).toBeNull()
    expect(gone.fixtures[BED].done).toBe(true)
  })

  it("is shooed once by two who press at the same moment", () => {
    const place = beside(ROOM)
    const start = evening({ on: BED })
    const players = ["ann", "bob"].map((id) => ({ id, place }))
    const gone = step({ ...start, players }, { ann: PRESS, bob: PRESS })
    const alone = step({ ...start, players: [players[0]] }, { ann: PRESS })
    expect(gone.cat).toEqual(alone.cat)
  })

  it("gets up as somebody lies down there", () => {
    const start = passing()
    const { down } = wayToBed(
      ...([world, start.doors, ROOM] as const),
      ...([world.guestRooms[ROOM].guestDestination, CONFIG] as const),
    )!
    const [pat] = start.guests
    const inBed = {
      ...{ ...pat, room: ROOM, plan: "stay" as const, place: down },
      doing: "reading" as const,
    }
    const minute = Math.floor(minutesOf(start))
    const state: GameState = {
      ...{ ...start, innOwns: ["cat"], guests: [inBed] },
      keys: {
        ...Object.fromEntries(ROOMS.map((room) => [room, "rack" as const])),
        [ROOM]: { kind: "guest", id: pat.id },
      },
      cat: { random: 1, on: BED, until: minute + naps.from },
    }
    expect(step(state).cat).not.toHaveProperty("on")
  })

  it("is saved where it sleeps", () => {
    const state = step(evening({ on: BED }))
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    const read = (cat: object) =>
      stateOf({ ...state, cat: { ...state.cat, ...cat } } as GameState, world)
    expect(read({})).not.toBeNull()
    expect(read({ on: "coffee-machine" })).toBeNull()
    expect(read({ random: -1 })).toBeNull()
    const fixtures = { ...state.fixtures, [BED]: { done: false, work: 0 } }
    expect(stateOf({ ...state, fixtures }, world)).toBeNull()
  })
})
