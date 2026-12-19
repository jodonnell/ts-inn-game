import { describe, expect, it } from "vitest"
import { bellRings } from "@/src/sim/opening"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { frozenTick } from "./frozen"

const alone = createGame(innWorld, { seed: 7, players: ["ann"] })
const inDifferentRooms: GameState = {
  ...createGame(innWorld, { seed: 7, players: ["ann", "bob"] }),
  players: [
    { id: "ann", place: innWorld.playerStarts[0] },
    { id: "bob", place: innWorld.guestRooms["room-2"].guestDestination },
  ],
}

describe.each([
  ["one player", alone],
  ["two players in different rooms", inDifferentRooms],
])("the bell, with %s", (_, start) => {
  it("rings once, in the first step, and never again", () => {
    let state = start
    const rings = [bellRings(state)]
    for (let i = 0; i < 100; i += 1) {
      state = frozenTick(innWorld, state)
      rings.push(bellRings(state))
    }
    expect(rings).toEqual([0, ...Array<number>(100).fill(1)])
  })

  it("counts the ring even after the guest is turned away", () => {
    const later: GameState = { ...start, step: 500, guests: [] }
    expect(bellRings(later)).toBe(1)
  })
})
