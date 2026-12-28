import { describe, expect, it } from "vitest"
import { MINUTES_PER_DAY, dayOf, minutesAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { wrongIn } from "@/src/sim/faults"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { NO_TROUBLE, until } from "./saturday"

/* What a new game of players begins with. */

const start = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })

describe("the inn as a new game begins", () => {
  it("is empty, with every key on the rack", () => {
    expect(start.guests).toEqual([])
    const holders = Object.values(start.keys)
    expect(holders).toHaveLength(Object.keys(innWorld.guestRooms).length)
    expect(new Set(holders)).toEqual(new Set(["rack"]))
  })

  it("has every room ready to be given out, and clean floors", () => {
    expect(start.mud).toEqual([])
    for (const room of Object.keys(innWorld.guestRooms)) {
      expect(wrongIn(innWorld, start, room), room).toBeNull()
      expect(isClosed(innWorld, start, room), room).toBe(false)
    }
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
  it("has a guest due for each room at least, spread over the day", () => {
    const { due } = tick(innWorld, start, {}).arrivals
    expect(due.length).toBeGreaterThanOrEqual(
      Object.keys(innWorld.guestRooms).length,
    )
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
