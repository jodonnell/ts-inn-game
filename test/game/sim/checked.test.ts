import { describe, expect, it } from "vitest"
import { gameRules } from "@/src/game/session/rules"
import type { WholeState } from "@/src/game/sim/state"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { withEvents } from "@/src/game/sim/events/now"
import { timeOf, stepsIn, MINUTES_PER_DAY, todayOf } from "@/src/sim/clock"
import { doorOf } from "@/src/sim/doors"
import { innWorld } from "@/src/sim/rooms"
import { after, begun, until, withTown } from "./days"

/*
 * What the game itself makes has to be let through as it is saved and read again, or sent to a
 * friend's window. Each of these once wasn't.
 */

const isRight = (state: WholeState) =>
  gameRules.stateOf(JSON.parse(JSON.stringify(state))) !== null

const first = begun()

const doorTo = (who: string) => {
  const { room } = first.guests.find(({ id }) => id === who)!
  return doorOf(innWorld, room!)!.id
}

describe("a guest who is held by the town", () => {
  const { teller } = first.town!
  const door = doorTo(teller!)

  it("no longer minds their door once it is shut", () => {
    const state: WholeState = {
      ...first,
      doors: { ...first.doors, [door]: false },
      guests: first.guests.map((each) =>
        each.id === teller ? { ...each, doorLeft: "noticed" } : each,
      ),
    }
    const next = after(state, 1)
    expect(next.town!.teller).toBe(teller)
    expect(isRight(next)).toBe(true)
  })
})

describe("a day in a town", () => {
  it("may bring more guests than one at an inn by itself", () => {
    const day = todayOf(first, TOWN_CONFIG) + 1
    const { newDay } = TOWN_CONFIG
    const left = day * MINUTES_PER_DAY + newDay - timeOf(first, TOWN_CONFIG)
    const empty: WholeState = {
      ...withTown(withEvents(first, {}), { teller: undefined }),
      step: first.step + Math.floor(stepsIn(left, TOWN_CONFIG)) - 1,
      ...{ guests: [], closedRooms: [], reopensOn: {}, projects: {} },
      keys: Object.fromEntries(
        Object.keys(first.keys).map((room) => [room, "rack"]),
      ),
    }
    const days = Array.from({ length: 12 }, (_, random) =>
      until({ ...empty, random }, ({ arrivals }) => arrivals.day === day),
    )
    const rooms = Object.keys(innWorld.guestRooms).length
    const most = rooms + TOWN_CONFIG.arrivals.extra.to - 1
    expect(days.map(({ arrivals }) => arrivals.due.length)).toContain(most)
    expect(days.filter((each) => !isRight(each))).toEqual([])
  })
})
