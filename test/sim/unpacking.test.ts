import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { luggageSizeOf } from "@/src/sim/luggage"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { isUnpacked, tidySpotsIn } from "@/src/sim/unpacking"
import { isOverlapping, type Rect } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { minutesOf } from "./saturday"
import { asleepSince } from "./tired"
import {
  afternoon,
  HOLDALL,
  lyingAt,
  ROOM,
  staying,
  SUITCASE,
  withPlayerAt,
} from "./withLuggage"

/** Nobody goes down to sit in the lobby. */
const world = { ...innWorld, seats: [] }
const { unpacksEvery } = CONFIG.luggage
/** When the afternoon of these tests begins. */
const NOW = minutesOf(afternoon({}))
const GUEST_SPOT = world.guestRooms[ROOM].guestDestination
const FAR = world.desk
const DROPPED = {
  [SUITCASE]: lyingAt(SUITCASE, GUEST_SPOT),
  [HOLDALL]: lyingAt(HOLDALL, GUEST_SPOT),
}
/** Both pieces are where a player has dropped them, with the player somewhere else. */
const dropped = (guest: Partial<Guest> = {}, place = FAR) =>
  withPlayerAt(
    afternoon(DROPPED, {
      guests: [{ ...staying(), luggageCame: "soon", ...guest }],
    }),
    place,
  )
/** So many minutes later. */
const after = (start: GameState, minutes: number): GameState => {
  let state = start
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1)
    state = frozenTick(world, state)
  return state
}
const rectOf = ({ luggage }: GameState, id: string): Rect => {
  const at = luggage[id]
  if (at.kind !== "floor") throw new Error("It isn't on a floor")
  return { x: at.x, y: at.y, ...luggageSizeOf(id, CONFIG) }
}
const areUnpacked = (state: GameState) =>
  [SUITCASE, HOLDALL].map((id) => isUnpacked(world, state, id, CONFIG))

describe("the luggage that was brought to a guest", () => {
  it("is put away by them one after another, and unpacked", () => {
    const start = dropped()
    expect(areUnpacked(start)).toEqual([false, false])
    const one = after(start, unpacksEvery + 1)
    expect(areUnpacked(one).filter(Boolean)).toHaveLength(1)
    const both = after(one, unpacksEvery + 1)
    expect(areUnpacked(both)).toEqual([true, true])
    const [big, small] = [SUITCASE, HOLDALL].map((id) => rectOf(both, id))
    expect(isOverlapping(big, small)).toBe(false)
    expect(stateOf(both, world)).toEqual(both)
    // Then it stays there.
    expect(after(both, 2 * unpacksEvery).luggage).toEqual(both.luggage)
  })

  it.each<[string, Partial<Guest>]>([
    ["sleep", asleepSince(NOW)],
    ["are angry", { doing: { upset: 0 } }],
    [
      "are out",
      { plan: "out", doing: undefined, place: world.wayOut!, wet: false },
    ],
  ])("stays where it was put while they %s", (_, guest) => {
    /** The luggage after the next step in which guests look after theirs. */
    const next = (start: GameState) => {
      const every = stepsIn(unpacksEvery, CONFIG)
      const step = Math.ceil(start.step / every) * every - 1
      return frozenTick(world, { ...start, step }).luggage
    }
    expect(next(dropped())).not.toEqual(DROPPED)
    expect(next(dropped(guest))).toEqual(DROPPED)
  })

  it("isn't moved before the eyes of a player", () => {
    const start = dropped({}, world.rooms[ROOM].markers.entrance)
    expect(after(start, 2 * unpacksEvery).luggage).toEqual(start.luggage)
  })

  it("is packed again on their last day, before they ask for it", () => {
    const both = after(dropped(), 2 * unpacksEvery + 2)
    const [guest] = both.guests
    const leaves = {
      ...both,
      guests: [{ ...guest, checkOutAt: Math.floor(minutesOf(both)) + 600 }],
    }
    expect(areUnpacked(leaves)).toEqual([false, false])
  })
})

describe("where luggage is put away", () => {
  const rooms = Object.keys(world.guestRooms)

  it.each(rooms)("has room for all that a guest can have: %s", (room) => {
    const id = SUITCASE
    const taken: Rect[] = []
    for (const spot of tidySpotsIn(world, room, "suitcase", CONFIG)) {
      const rect = { ...spot, ...luggageSizeOf(id, CONFIG) }
      if (!taken.some((each) => isOverlapping(each, rect))) taken.push(rect)
    }
    expect(taken.length).toBeGreaterThanOrEqual(CONFIG.luggage.pieces.to)
  })

  it.each(rooms)("is on the floor, and in nobody's way: %s", (room) => {
    const { floors, furniture, fixtures, doors, bin, walls } = world.rooms[room]
    const { guestDestination, atDesk } = world.guestRooms[room]
    const [floor] = floors
    for (const kind of ["suitcase", "holdall"] as const)
      for (const spot of tidySpotsIn(world, room, kind, CONFIG)) {
        const rect = { ...spot, ...CONFIG.luggage.sizes[kind] }
        const { x, y, width, height } = rect
        expect(x).toBeGreaterThanOrEqual(floor.x)
        expect(y).toBeGreaterThanOrEqual(floor.y)
        expect(x + width).toBeLessThanOrEqual(floor.x + floor.width)
        expect(y + height).toBeLessThanOrEqual(floor.y + floor.height)
        const others = [
          ...[...furniture, ...fixtures, ...doors, ...walls],
          ...(bin ? [bin] : []),
        ]
        expect(others.some((each) => isOverlapping(each, rect))).toBe(false)
        for (const place of [guestDestination, ...(atDesk ? [atDesk] : [])])
          expect(isOverlapping({ ...place, width: 1, height: 1 }, rect)).toBe(
            false,
          )
      }
  })
})
