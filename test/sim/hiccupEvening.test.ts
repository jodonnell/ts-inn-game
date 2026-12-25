import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { dayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { hiccupEvening } from "@/src/sim/hiccupEvening"
import { isHiccuping } from "@/src/sim/hiccups"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { HOUR, minutesOf, until } from "./saturday"

describe("a game that begins on an evening with the hiccups", () => {
  const players = ["ann", "bob"]

  it.each([1, 2, 3])("has somebody get them soon: seed %i", (seed) => {
    const start = hiccupEvening(world, { seed, players })
    expect(stateOf(start, world)).toBe(start)
    expect(start.players.map(({ id }) => id)).toEqual(players)
    expect(dayOf(minutesOf(start), CONFIG)).toBe(CONFIG.troubles.fromDay)
    expect(start.guests.length).toBeGreaterThan(1)
    const isSitting = ({ guests }: GameState) =>
      guests.some((guest) => isHiccuping(guest) && guest.plan === "sit")
    const states = until(world, start, isSitting, {
      latest: minutesOf(start) + 2 * HOUR,
    })
    expect(stateOf(states.at(-1)!, world)).toBe(states.at(-1))
  })
})
