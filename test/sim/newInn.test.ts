import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, dayOf, minutesAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { wrongIn } from "@/src/sim/faults"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { nextRepair } from "@/src/sim/repairs"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { NO_TROUBLE, until } from "./saturday"

/* What a new game of players begins with. */

const start = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
const ROOMS = Object.keys(innWorld.guestRooms)
const OPEN = ROOMS.filter((room) => !innWorld.guestRooms[room].isBoardedUp)

describe("the inn as a new game begins", () => {
  it("is empty, with every key on the rack", () => {
    expect(start.guests).toEqual([])
    const holders = Object.values(start.keys)
    expect(holders).toHaveLength(ROOMS.length)
    expect(new Set(holders)).toEqual(new Set(["rack"]))
  })

  it("has clean floors, and every room ready to be given out that isn't boarded up", () => {
    expect(start.mud).toEqual([])
    for (const room of ROOMS)
      expect(wrongIn(innWorld, start, room), room).toBeNull()
    expect(roomsToGiveIn(innWorld, start)).toEqual(OPEN)
  })

  it("has the two rooms at the far end of the hallway boarded up, to be repaired", () => {
    expect(start.closedRooms).toEqual(["room-4", "room-5"])
    expect(start.reopensOn).toEqual({})
    expect(stateOf(start, innWorld)).toBe(start)
    expect(nextRepair(innWorld, start, CONFIG)?.room).toBe("room-4")
  })

  it("begins at the hour at which players get up, in the manager's room", () => {
    const now = minutesAt(start.step, CONFIG)
    expect(dayOf(now, CONFIG)).toBe(0)
    expect(now % MINUTES_PER_DAY).toBe(CONFIG.bedtime.wakeAt)
    for (const { place, inBed } of start.players) {
      expect(roomAt(innWorld, place)).toBe("manager-room")
      expect(inBed).toBeUndefined()
    }
  })

  it("has the power on, and a fire that burns", () => {
    expect(start.power).toBeNull()
    expect(start.fire.fed).toBe(minutesAt(start.step, CONFIG))
  })
})

describe("the first day of a new game", () => {
  it("has a guest due for each open room at least, spread over the day", () => {
    const { due } = tick(innWorld, start, {}).arrivals
    expect(due.length).toBeGreaterThanOrEqual(OPEN.length)
    // Not a crowd
    expect(due.at(-1)! - due[0]).toBeGreaterThan(3 * 60)
  })

  it("has the first of them come in by themselves", () => {
    const { arrivals } = tick(innWorld, start, {})
    const came = until(
      innWorld,
      { ...start, ...NO_TROUBLE },
      ({ guests }) => guests.length > 0,
      { latest: arrivals.due[0] + 60 },
    ).at(-1)!
    expect(came.guests).toHaveLength(1)
    expect(came.guests[0]).toMatchObject({ plan: "comeIn", room: null })
  })
})
