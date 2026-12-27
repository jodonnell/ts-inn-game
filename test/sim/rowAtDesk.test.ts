import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { isStuck } from "@/src/sim/walking"
import { findRoom } from "@/src/sim/world"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_ROOM_1 } from "../ui/inn"
import { frozenTick } from "./frozen"

const [opening] = gameWith({}).guests
const { desk } = innWorld
const lobby = findRoom(innWorld, desk)!

it("has more guests than fit in one row at the desk wait on the floor all the same, each on a spot of their own", () => {
  const { width } = innWorld.rooms[lobby]
  // The row begins at the bell, some way into the room.
  const many = Math.ceil(width / CONFIG.guestSize)
  const guests = Array.from({ length: many }, (_, index) => ({
    ...{ ...opening, id: `guest-${index + 1}`, place: desk },
    plan: "comeIn" as const,
  }))
  const nobodyNear = { ann: { place: IN_ROOM_1 }, bob: { place: IN_ROOM_1 } }
  let state = gameWith(nobodyNear, { guests })
  const isWaiting = () => state.guests.every(({ plan }) => plan === "wait")
  for (let i = 0; i < 3000 && !isWaiting(); i += 1)
    state = frozenTick(innWorld, state, {})
  expect(isWaiting()).toBe(true)
  const places = state.guests.map(({ place }) => place)
  expect(new Set(places.map(({ x, y }) => `${x}, ${y}`)).size).toBe(many)
  for (const place of places) {
    expect(findRoom(innWorld, place)).toBe(lobby)
    expect(isStuck(place, innWorld.rooms[lobby], CONFIG)).toBe(false)
  }
})
