import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { TOWN_LINES } from "@/src/sim/townspeople"
import {
  last,
  only,
  playUntil,
  townIn,
  townRules,
  waitingFromTown,
} from "./townNight"

/* Now and then somebody from the town would rather stay, and becomes a guest. */

const rules = townRules({ come: only(0), wantsRoom: 100 })
const start = waitingFromTown({ bar: { day: 1, most: 1, had: 1 } })
const isGone = (state: GameState) => townIn(state).length === 0
const goesHome = (state: GameState) => last(playUntil(state, isGone, rules))

describe("somebody from the town who has had a drink", () => {
  const night = playUntil(start, isGone, rules)
  const after = last(night)

  it("may ask for a room, and comes back in as a guest with a bag", () => {
    const said = night.flatMap(townIn).map(({ says }) => says?.line)
    expect(said).toContain(TOWN_LINES.wantsRoom)
    expect(after.guests).toHaveLength(1)
    const [guest] = after.guests
    expect(guest).toMatchObject({ room: null, look: townIn(start)[0].look })
    expect(Object.keys(after.luggage).some((id) => id.includes(guest.id))).toBe(
      true,
    )
    expect(after.arrivals.came).toBe(start.arrivals.came + 1)
    expect(stateOf(after, world)).toBe(after)
  })

  it("comes to the desk then, as others do", () => {
    const waits = ({ guests: [guest] }: GameState) => guest?.plan === "wait"
    const there = last(playUntil(after, waits, rules))
    expect(waits(there)).toBe(true)
    expect(roomAt(world, there.guests[0].place)).toBe(roomAt(world, world.desk))
    expect(stateOf(there, world)).toBe(there)
  })

  it("goes home if the sign is off, or if others will need the rooms", () => {
    expect(goesHome({ ...start, noVacancy: true }).guests).toEqual([])
    const { arrivals } = start
    const rooms = Object.keys(world.guestRooms).length
    const due = Array.from(
      { length: rooms },
      (_, i) => 2 * 24 * 60 - 1 + i / 100,
    )
    const full: GameState = { ...start, arrivals: { ...arrivals, day: 1, due } }
    expect(goesHome(full).guests).toEqual([])
  })

  it("goes home if they had nothing, or had too much", () => {
    const { bar } = townIn(start)[0]
    for (const had of [undefined, 3]) {
      const visit = {
        ...bar,
        most: 3,
        had,
        ...(!had && { wants: "beer" as const, since: 0 }),
      }
      expect(goesHome(waitingFromTown({ bar: visit })).guests).toEqual([])
    }
  })
})
