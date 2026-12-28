import { expect, it, vi } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { spotFor } from "@/src/sim/housework"
import { brokenIn, stepBoards } from "@/src/sim/boards"
import { stepWebs } from "@/src/sim/cobwebs"
import { doorOf } from "@/src/sim/doors"
import { litterIn, luggageIn } from "@/src/sim/litter"
import { allHeldOf, hasRoomFor } from "@/src/sim/loose"
import { stockIn } from "@/src/sim/laundry"
import { stepMice } from "@/src/sim/panic"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState } from "@/src/sim/state"
import { stepDoorClosers } from "@/src/sim/doorClosers"
import { middleOf, roomAt, suiteOf } from "@/src/sim/world"
import { lyingAt, OWNER, SUITCASE } from "./withLuggage"
import { busyMorning } from "./busyMorning"

/*
 * What there is more of in a bigger inn is gone through once, and not again while it is as it
 * was: rules ask for it many times in each step.
 */

const game = busyMorning(world, { seed: 1, players: ["ann"] })
const ANN = { id: "ann" }

/** The same things, with a count of how often anybody looks at one, or goes through all. */
const watched = <T extends object>(things: T) => {
  const seen = { looks: 0 }
  const all = new Proxy(things, {
    ownKeys(them) {
      seen.looks += 1
      return Reflect.ownKeys(them)
    },
    get(them, id) {
      seen.looks += 1
      return Reflect.get(them, id) as unknown
    },
  })
  return { all, seen }
}

/** How often anybody looks at things as it is asked again, and that it says the same. */
const looksAgain = (seen: { looks: number }, ask: () => unknown): number => {
  const first = ask()
  expect(seen.looks).toBeGreaterThan(0)
  seen.looks = 0
  const again = ask()
  const { looks } = seen
  expect(again).toStrictEqual(first)
  return looks
}

it("goes once through all things for what is in somebody's hands", () => {
  const { all: litter, seen } = watched(game.litter)
  const state = { ...game, litter }
  expect(looksAgain(seen, () => hasRoomFor(state, "litter", ANN, CONFIG))).toBe(
    0,
  )
})

it("says who has what as soon as it is so", () => {
  const [id] = Object.keys(game.litter)
  expect(allHeldOf(game.litter, ANN.id)).toEqual([])
  const held = { kind: "carried", by: ANN.id } as const
  const litter = { ...game.litter, [id]: held }
  expect(allHeldOf(litter, ANN.id)).toEqual([[id, held]])
  expect(allHeldOf(litter, "bob")).toEqual([])
})

it("goes once through all things for what lies in a room", () => {
  const { all: litter, seen } = watched(game.litter)
  const { all: luggage, seen: seenLuggage } = watched({
    [SUITCASE]: lyingAt(SUITCASE, world.desk),
  })
  const state = { ...game, litter, luggage }
  const lobby = roomAt(world, world.desk)
  expect(looksAgain(seen, () => litterIn(world, state, "room-3", CONFIG))).toBe(
    0,
  )
  expect(
    looksAgain(seenLuggage, () => luggageIn(world, state, lobby, CONFIG)),
  ).toBe(0)
  expect(luggageIn(world, state, lobby).map(({ id }) => id)).toEqual([SUITCASE])
})

it("says what lies in a room as soon as it does", () => {
  const at = lyingAt(SUITCASE, world.desk)
  const lobby = roomAt(world, middleOf(world.counter!.front))
  const isThere = (luggage: typeof game.luggage) =>
    luggageIn(world, { luggage }, lobby).length === 1
  expect(isThere({ [SUITCASE]: at })).toBe(true)
  expect(isThere({ [SUITCASE]: { kind: "carried", by: OWNER } })).toBe(false)
})

it("goes once through the guest rooms for whose bathroom it is", () => {
  const { all: guestRooms, seen } = watched(world.guestRooms)
  const [[room, { bathroom }]] = Object.entries(world.guestRooms)
  expect(looksAgain(seen, () => suiteOf({ guestRooms }, bathroom!))).toBe(0)
  expect(suiteOf({ guestRooms }, bathroom!)).toBe(room)
  expect(suiteOf({ guestRooms }, room)).toBe(room)
  expect(suiteOf({ guestRooms }, "lobby")).toBeUndefined()
})

it("works out once where who cleans stands, for as long as they are at it", () => {
  const { rooms } = world
  const room = "room-3"
  const { all, seen } = watched(rooms[room])
  const own = { ...world, rooms: { ...rooms, [room]: all } }
  const [bed] = rooms[room].fixtures
  const task = { at: bed, room }
  expect(looksAgain(seen, () => spotFor(own, task, CONFIG))).toBe(0)
  expect(spotFor(own, task, CONFIG)).toEqual(spotFor(world, task, CONFIG))
  // And anew for anything else in there
  const { x, y } = rooms[room].markers.entrance
  const mud = { at: { x, y, width: 0, height: 0 }, room }
  expect(spotFor(own, mud, CONFIG)).toEqual({ x, y })
})

it("goes once through the cobwebs until the first of them is back", () => {
  const ids = Object.values(world.rooms).flatMap(({ webs = [] }) =>
    webs.map(({ id }) => id),
  )
  const [first, BACK] = [ids[0], 100]
  const { all: webs, seen } = watched(
    Object.fromEntries(ids.map((id, i) => [id, { backAt: BACK + i }])),
  )
  const state = { ...game, webs, players: [] }
  const step = (now: number, job?: string) =>
    stepWebs(world, state, job ? [{ job, work: 1 }] : [], now, CONFIG).webs
  expect(looksAgain(seen, () => step(BACK - 1))).toBe(0)
  expect(step(BACK - 1)).toBe(webs)
  expect(Object.keys(step(BACK))).toEqual(ids.slice(1))
  expect(first in step(BACK - 1)).toBe(true)
})

it("goes once through the floorboards while all of them are mended", () => {
  const [first, ...others] = brokenIn(world)
  const { all: boards, seen } = watched(
    Object.fromEntries(others.map((id) => [id, "mended" as const])),
  )
  const step = (job?: string) =>
    stepBoards(
      world,
      { ...game, boards },
      job ? [{ job, work: 1 }] : [],
      CONFIG,
    )
  expect(looksAgain(seen, () => step())).toBe(0)
  expect(step()).toBe(boards)
  expect(step(first)).toEqual({ ...boards, [first]: { work: 1 } })
})

it("goes once through the rooms from which somebody may pass a mouse", () => {
  const { all: rooms, seen } = watched(world.rooms)
  const inn = { ...world, rooms }
  expect(Object.values(game.mice)).toContain("notYet")
  expect(looksAgain(seen, () => stepMice(inn, game, CONFIG))).toBe(0)
})

it("looks once for the door of a room", () => {
  const { all: rooms, seen } = watched(world.rooms)
  const inn = { ...world, rooms }
  expect(looksAgain(seen, () => doorOf(inn, "room-1"))).toBe(0)
  // Another inn may have none.
  const shut = { ...world.rooms["room-1"], doors: [] }
  expect(doorOf(world, "room-1")).toBeDefined()
  expect(
    doorOf({ ...world, rooms: { ...world.rooms, "room-1": shut } }, "room-1"),
  ).toBeUndefined()
})

it("puts what lies in a room together once, and again with each more", () => {
  const { all: rooms, seen } = watched(world.rooms)
  const inn = { ...world, rooms }
  const lookups = vi.spyOn(WeakMap.prototype, "get")
  expect(looksAgain(seen, () => litterIn(inn, game, "lobby"))).toBe(0)
  lookups.mockClear()
  const lying = litterIn(inn, game, "lobby")
  const { length } = lookups.mock.calls
  lookups.mockRestore()
  expect(length).toBe(1)
  // Whoever asks may do with the list as they like.
  lying.pop()
  const { x, y, room } = { ...world.desk, room: roomAt(world, world.desk) }
  const bags = { "bag-lobby-1": { kind: "floor", x, y } } as const
  const more = litterIn(inn, { ...game, bags }, room).map(({ id }) => id)
  expect(more).toEqual([
    ...litterIn(inn, game, room).map(({ id }) => id),
    "bag-lobby-1",
  ])
})

it("looks once for both sides of a door that shuts itself", () => {
  const { all: rooms, seen } = watched(world.rooms)
  const inn = { ...world, rooms }
  const { id } = doorOf(world, "room-1")!
  const doors = { ...game.doors, [id]: true }
  const state = { ...game, players: [], innOwns: ["doorClosers"], doors }
  const shuts = () => stepDoorClosers(inn, state as GameState, CONFIG)
  expect(looksAgain(seen, shuts)).toBe(0)
})

it("looks in nobody's hands for shelves that a room doesn't have", () => {
  const { all: linen, seen } = watched(game.linen)
  const { all: towels, seen: seenTowels } = watched(game.towels)
  const state = { ...game, linen, towels }
  const by = { ...ANN, owns: [] }
  const closet = Object.keys(world.rooms).find((room) =>
    world.rooms[room].furniture.some(({ kind }) => kind === "linens"),
  )!
  expect(stockIn(world, state, by, "lobby", CONFIG)).toEqual([])
  expect(seen.looks + seenTowels.looks).toBe(0)
  expect(stockIn(world, state, by, closet, CONFIG)).not.toEqual([])
  expect(seen.looks).toBeGreaterThan(0)
})
