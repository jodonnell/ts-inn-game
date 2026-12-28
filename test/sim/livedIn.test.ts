import { describe, expect, it } from "vitest"
import { hasRoomToSpare } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import {
  canBeKept,
  isFull,
  isReadyToGive,
  roomToKeep,
} from "@/src/sim/freeRooms"
import { tick } from "@/src/sim/tick"
import type { GameState } from "@/src/sim/state"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"

/* Rooms in which somebody lives who is no guest. */

const ROOMS = Object.keys(world.guestRooms)
const [theirs, ...others] = ROOMS
const empty: GameState = {
  ...{ ...emptyInn(1, 12 * HOUR), ...dusted(world), closedRooms: [] },
}
const lived = (rooms: readonly string[]): GameState => ({
  ...empty,
  livedIn: Object.fromEntries(rooms.map((room) => [room, `who has ${room}`])),
  keys: {
    ...empty.keys,
    ...Object.fromEntries(
      rooms.map((room) => [room, { kind: "guest", id: `who has ${room}` }]),
    ),
  },
})

describe("a room that somebody lives in who is no guest", () => {
  it("is given to nobody else, now or tomorrow", () => {
    expect(isReadyToGive(world, empty, theirs)).toBe(true)
    expect(isReadyToGive(world, lived([theirs]), theirs)).toBe(false)
    expect(isReadyToGive(world, lived([theirs]), others[0])).toBe(true)
    expect(canBeKept(world, lived([theirs]), theirs)).toBe(false)
    expect(roomToKeep(world, lived([theirs]))).toBe(others[0])
  })

  it("is one less for guests to come for", () => {
    const some = lived(others)
    expect(isFull(world, [], some)).toBe(false)
    expect(isFull(world, [], lived(ROOMS))).toBe(true)
    const day = some.arrivals.day + 1
    const quiet = { ...lived(ROOMS), guests: [] }
    expect(hasRoomToSpare(world, { ...empty, guests: [] }, day, CONFIG)).toBe(
      true,
    )
    expect(hasRoomToSpare(world, quiet, day, CONFIG)).toBe(false)
  })

  it("has its key with them, and stays theirs as the game goes on", () => {
    const state = lived([theirs])
    expect(stateOf(state, world)).not.toBeNull()
    let next = state
    for (let i = 0; i < 40; i += 1) next = tick(world, next, {})
    expect(next.livedIn).toEqual(state.livedIn)
    expect(next.keys[theirs]).toEqual(state.keys[theirs])
  })

  it("is neither closed nor a guest's, and its key is with nobody else", () => {
    const state = lived([theirs])
    const { livedIn: _, ...rest } = state
    void _
    for (const wrong of [
      rest,
      { ...state, closedRooms: [theirs] },
      { ...state, keys: { ...state.keys, [theirs]: "rack" as const } },
      { ...state, livedIn: { lobby: "somebody" } },
    ])
      expect(stateOf(wrong, world)).toBeNull()
  })
})
