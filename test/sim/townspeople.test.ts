import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { isBarSeat } from "@/src/sim/bar"
import { innWorld as world } from "@/src/sim/rooms"
import { isInStreet, roomAt } from "@/src/sim/world"
import { emptyEvening, last, playUntil, sitting, townIn } from "./townNight"

/*
 * People from the town who come into the bar for a drink, in an inn without guests.
 */

const start = emptyEvening()
const comes = playUntil(start, (state) => townIn(state).length > 0)
const sits = playUntil(last(comes), (state) => sitting(state).length > 0)
const orders = playUntil(last(sits), (state) =>
  sitting(state).some(({ bar }) => bar.wants !== undefined),
)

describe("somebody from the town", () => {
  it("comes in from the street once the bar is open, and is no guest", () => {
    const [who] = townIn(last(comes))
    expect(isInStreet(world, who.place)).toBe(true)
    expect(last(comes).guests).toEqual([])
    expect(last(comes).arrivals).toEqual(start.arrivals)
  })

  it("goes by the lobby and the passage to a free seat there, and orders", () => {
    const [{ id }] = townIn(last(comes))
    const been = [...comes, ...sits].flatMap((state) =>
      townIn(state)
        .filter((each) => each.id === id)
        .map(({ place }) => roomAt(world, place)),
    )
    const lobby = roomAt(world, world.desk)
    expect([...new Set(been)].slice(1)).toEqual([
      ...[lobby, world.passage, world.bar],
    ])
    const [who] = sitting(last(orders))
    expect(isBarSeat(world, who.seat)).toBe(true)
    expect(["whiskey", "beer", "cocktail"]).toContain(who.bar.wants)
  })

  it("is as a save may have them, all the way", () => {
    for (const states of [comes, sits, orders])
      for (const state of states.filter((_, i) => i % 20 === 0))
        expect(stateOf(state, world)).toBe(state)
  })
})
