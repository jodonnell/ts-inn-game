import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { looksOut } from "@/src/sim/lookingOut"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { setWasherOff } from "@/src/sim/walkingWasher"
import { isWhereWasherGoes } from "@/src/sim/washer"
import { grownInn, grownState, wing } from "./grownInn"

/* What goes on along the hallway of the inn as before, once a wing has one of its own. */

it("has the walking washer go on banging at the doors of its own hallway", () => {
  // Enough for a door of the wing to have its turn
  const doors = new Set<string>()
  let state: GameState = setWasherOff(grownInn, grownState)
  while (state.walker && doors.size < 4) {
    state = tick(world, state, {})
    const { walker } = state
    if (!walker) break
    expect(isWhereWasherGoes(grownInn, walker.place)).toBe(true)
    if (walker.door) doors.add(walker.door)
  }
  expect(doors.size).toBeGreaterThan(1)
  expect(wing.guestRooms.filter((room) => doors.has(room))).toEqual([])
  expect(stateOf(state, world)).toBe(state)
})

it("has nobody of the wing look out at children who run along the other hallway", () => {
  const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
  const inRoom = (room: string) => ({
    ...{ ...guest, id: `in-${room}`, room },
    place: grownInn.guestRooms[room].guestDestination,
  })
  const guests = [wing.guestRooms[0], "room-3"].map(inRoom)
  const rooms = looksOut(grownInn, { guests }, CONFIG).map(({ room }) => room)
  expect(rooms).toEqual(["room-3"])
})
