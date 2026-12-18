import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { seedRandom } from "@/src/sim/random"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"

const start = { map: "hallway", x: 12800, y: 25600 }

describe("createGame", () => {
  it("starts at step 0, with one player in the hallway, every key on the rack, a guest at the desk, and no mud or payments", () => {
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
      guests: [
        {
          id: "soaked-guest",
          place: { map: "hallway", x: 54400, y: 25600 },
          plan: "wait",
          room: null,
          moved: false,
          looked: 0,
          wet: true,
          sinceMud: 0,
        },
      ],
      payments: [],
    })
  })

  it("starts any number of players side by side, in the order given", () => {
    const players = ["bob", "ann", "cid"]
    expect(createGame(innWorld, { seed: 7, players }).players).toEqual([
      { id: "bob", place: start },
      { id: "ann", place: { ...start, x: start.x + 3200 } },
      { id: "cid", place: { ...start, x: start.x + 6400 } },
    ])
  })

  it("starts each player where they can walk", () => {
    const players = ["ann", "bob", "cid", "dee"]
    for (const { place } of createGame(innWorld, { seed: 7, players }).players)
      expect(isStuck(place, innWorld.maps[place.map], CONFIG)).toBe(false)
  })

  it("refuses two players with the same id", () => {
    expect(() =>
      createGame(innWorld, { seed: 7, players: ["ann", "bob", "ann"] }),
    ).toThrow("Two players have the same id: ann, bob, ann")
  })
})
