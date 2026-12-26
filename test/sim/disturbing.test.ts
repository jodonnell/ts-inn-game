import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import type { GameState, Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { quietInn as innWorld } from "../quietInn"
import { roomAt, type Place } from "@/src/sim/world"
import { gameWith } from "../ui/inn"

const room = "room-3"
const { guestDestination, hallwayEntrance, interiorEntrance } =
  innWorld.guestRooms[room]
const door = innWorld.rooms.hallway.doors.find(({ to }) => to.room === room)!

/** Settled in to room 3, at where a guest goes in it. */
const guest: Guest = {
  ...gameWith({}).guests[0],
  ...{ plan: "stay", room, place: guestDestination, waited: 0 },
}

/** Ann at a place, with the door of room 3 open, and the guest. */
const gameFrom = (ann: Place, changes: Partial<Guest> = {}): GameState => {
  const state = gameWith(
    { ann: { place: ann } },
    { guests: [{ ...guest, ...changes }] },
  )
  return { ...state, doors: { ...state.doors, [door.id]: true } }
}

/** Ann walks from the hallway into room 3. The game as she is just in. */
const walkedIn = (changes: Partial<Guest> = {}) => {
  const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
  const input = { ...NO_INPUT, moveY }
  let state = gameFrom(hallwayEntrance, changes)
  while (roomAt(innWorld, state.players[0].place) !== room) {
    state = tick(innWorld, state, { ann: input })
  }
  return state
}

describe("disturbing a guest who has settled in", () => {
  it("is coming into their room", () => {
    expect(roomAt(innWorld, hallwayEntrance)).not.toBe(room)
    expect(walkedIn().guests[0].disturbed).toBe(true)
  })

  it("isn't staying on in it, as from making the bed while they looked", () => {
    expect(roomAt(innWorld, interiorEntrance)).toBe(room)
    // A step to settle in, as the room is ready, and one more of staying
    const looking = gameFrom(interiorEntrance, { plan: "inspect" })
    const state = tick(innWorld, tick(innWorld, looking, {}), {})
    expect(state.guests[0].plan).toBe("stay")
    expect(state.guests[0].disturbed).toBeUndefined()
  })

  it("costs a star of their stay, once", () => {
    const { ready, disturbed } = CONFIG.stars
    expect(disturbed).toBeLessThan(0)
    expect(stayOf({ ...guest, disturbed: true })).toEqual({
      ...{ stars: ready + disturbed, reasons: ["disturbed"] },
    })
  })

  it("comes last of what is told of the stay", () => {
    const waited = CONFIG.longWaitSteps
    const slow = { ...guest, wrong: "bed", waited, disturbed: true } as const
    expect(stayOf(slow)?.reasons).toEqual(["bed", "longWait", "disturbed"])
  })
})
