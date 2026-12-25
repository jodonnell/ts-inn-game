import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { bringRaccoon } from "@/src/sim/raccoon"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { middleOf } from "@/src/sim/world"
import { isClosed } from "@/src/sim/openRooms"
import { drives } from "./bots"
import { at, DAY, fridayNight, HOUR } from "./saturday"

/*
 * A whole raccoon in the inn as it is: driven out by one player, and left alone.
 */

const FRONT = frontDoorOf(world)!.id
const NOON = 2 * DAY + 12 * HOUR
const SEEDS = [1, 2, 3, 4, 5]
const came = (seed: number, isOpen: boolean): GameState => {
  const night = at(fridayNight(world, { seed }), NOON)
  const start: GameState = {
    ...{ ...night, step: night.step + seed, guests: [] },
    troubles: { random: 1, day: 2, due: [], seen: [] },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    bins: Object.fromEntries(Object.keys(night.bins).map((room) => [room, 2])),
    doors: Object.fromEntries(
      Object.keys(night.doors).map((id) => [id, isOpen]),
    ),
    players: [{ id: "ann", place: middleOf(world.rooms.hallway.floors[0]) }],
  }
  return bringRaccoon(world, start, CONFIG)
}

describe("the raccoon in the inn", () => {
  it("is driven out by a player alone, once the doors are open", () => {
    const minutes = SEEDS.map((seed) => {
      let state = came(seed, true)
      const from = state.step
      while (state.raccoon) {
        if (state.step - from > stepsIn(6 * HOUR, CONFIG))
          throw new Error(`It is still there with seed ${seed}`)
        state = tick(world, state, { ann: drives(state, state.raccoon.place) })
      }
      return (state.step - from) / CONFIG.stepsPerSecond / 60
    })
    // Long before it would leave by itself
    expect(Math.max(...minutes)).toBeLessThan(4)
  })

  it.each(SEEDS)(
    "goes round, and home in the end, if left alone: %i",
    (seed) => {
      const start = came(seed, false)
      // Out of its way, behind a shut door
      const { players } = fridayNight(world, { seed })
      let state: GameState = { ...start, players }
      const from = state.step
      while (state.raccoon) {
        if (state.step - from > stepsIn(9 * HOUR, CONFIG))
          throw new Error("It never leaves")
        state = tick(world, state, {})
        if (state.step % 100 === 0) expect(stateOf(state, world)).toBe(state)
      }
      for (const [room, count] of Object.entries(state.bins))
        if (!isClosed(world, state, room)) expect(count).toBe(0)
      expect(state.doors[FRONT]).toBe(true)
    },
  )
})
