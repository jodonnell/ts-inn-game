import { describe, expect, it } from "vitest"
import { locked } from "@/locked"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"

describe("what the rules go by, in tests", () => {
  it("can't be changed by one test for the next", () => {
    for (const shared of [
      CONFIG,
      CONFIG.bedtime,
      innWorld,
      innWorld.rooms,
      TOWN,
    ])
      expect(() => Object.assign(shared, { changed: true })).toThrow(TypeError)
  })
})

describe("locked", () => {
  it("locks lists and records all the way in, also those that go round", () => {
    const list = [{ at: { x: 1 } }]
    const round: { list: typeof list; self?: object } = { list }
    round.self = round
    expect(locked(round)).toBe(round)
    expect(() => list.push({ at: { x: 2 } })).toThrow(TypeError)
    expect(() => (list[0].at.x = 2)).toThrow(TypeError)
  })

  it("leaves what is there to be written to, and what isn't a thing", () => {
    const { known, bytes } = locked({
      known: new Map(),
      bytes: new Uint8Array(1),
    })
    known.set("a", 1)
    bytes[0] = 7
    expect(known.size + bytes[0]).toBe(8)
    expect(locked(null)).toBe(null)
    expect(locked(3)).toBe(3)
  })
})
