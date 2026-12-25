import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { innWorld as world } from "@/src/sim/rooms"
import { taxiDay } from "@/src/sim/taxiDay"
import { isSearchedFor } from "@/src/sim/vanished"
import { DAY, minutesOf, until } from "./saturday"

it.each([[["p1"]], [["p1", "p2"]]])(
  "is a morning on which somebody vanishes soon, for %j",
  (players) => {
    const state = taxiDay(world, { seed: 5, players })
    expect(stateOf(state, world)).toBe(state)
    expect(state.players.map(({ id }) => id)).toEqual(players)
    const start = minutesOf(state)
    expect(start).toBeGreaterThan(2 * DAY)
    const states = until(world, state, isSearchedFor, { latest: start + 30 })
    for (const each of [states[1], states.at(-1)!])
      expect(stateOf(each, world)).toBe(each)
  },
)
