import { describe, expect, it } from "vitest"
import { seedRandom } from "@/src/sim/random"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

const start = { map: "hallway", x: 12800, y: 25600 }

describe("createGame", () => {
  it("starts at step 0, with one player in the hallway, every key on the rack, and no mud, guests or payments", () => {
    expect(createGame(innWorld, { seed: 7, players: ["ann"] })).toEqual({
      step: 0,
      random: seedRandom(7),
      players: [{ id: "ann", place: start }],
      fixtures: {
        "bed-1": { done: true, work: 0 },
        "bed-2": { done: true, work: 0 },
        "leak-1": { done: false, work: 0 },
      },
      keys: { "room-1": "rack", "room-2": "rack" },
      mud: [],
      guests: [],
      payments: [],
    })
  })

  it("starts any number of players on the same spot, in the order given", () => {
    const players = ["bob", "ann", "cid"]
    expect(createGame(innWorld, { seed: 7, players }).players).toEqual(
      players.map((id) => ({ id, place: start })),
    )
  })

  it("refuses two players with the same id", () => {
    expect(() =>
      createGame(innWorld, { seed: 7, players: ["ann", "bob", "ann"] }),
    ).toThrow("Two players have the same id: ann, bob, ann")
  })
})
