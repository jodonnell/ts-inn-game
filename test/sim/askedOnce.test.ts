import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { spotFor } from "@/src/sim/housework"
import { litterIn, luggageIn } from "@/src/sim/litter"
import { allHeldOf, hasRoomFor } from "@/src/sim/loose"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { middleOf, roomAt, suiteOf } from "@/src/sim/world"
import { lyingAt, OWNER, SUITCASE } from "./withLuggage"

/*
 * What there is more of in a bigger inn is gone through once, and not again while it is as it
 * was: rules ask for it many times in each step.
 */

const game = createGame(world, { seed: 1, players: ["ann"] })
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
  expect(ask()).toStrictEqual(first)
  return seen.looks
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
