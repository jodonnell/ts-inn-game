import { expect, it } from "vitest"
import { createEars } from "@/src/session/sounds"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"

const { desk } = world
const { hallwayEntrance, guestDestination } = world.guestRooms["room-1"]
const game = createGame(world, { seed: 1, players: ["ann"] })

/** How loud bees at one place are for a player at another. */
const heardFrom = (player: Place, place?: Place) => {
  const state: GameState = {
    ...game,
    players: [{ id: "ann", place: player }],
    ...(place && { bees: { place, random: 1, rests: 1 } }),
  }
  let loudness = -1
  createEars({
    ...{ world, playerId: "ann", play() {}, hush() {} },
    loop: (name, now) => {
      if (name === "bees") loudness = now
    },
  })(state)
  return loudness
}

it("has bees buzz, louder the nearer they are, and softly behind a door", () => {
  expect(heardFrom(desk)).toBe(0)
  expect(heardFrom(desk, desk)).toBe(1)
  const behind = heardFrom(hallwayEntrance, guestDestination)
  expect(behind).toBeGreaterThan(0)
  expect(behind).toBeLessThan(0.5)
  expect(heardFrom(desk, guestDestination)).toBeLessThan(behind)
})
