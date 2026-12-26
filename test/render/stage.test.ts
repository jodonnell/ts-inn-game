import { describe, expect, it } from "vitest"
import { workedOut } from "@/src/render/stage"
import { innWorld } from "@/src/sim/rooms"
import { grownInn } from "../sim/grownInn"

describe("workedOut", () => {
  it("works something out once for the inn as it is, and again once it has grown", () => {
    const here = { world: innWorld }
    const asked: unknown[] = []
    const rooms = workedOut(here, (world) => {
      asked.push(world)
      return Object.keys(world.rooms)
    })
    expect(rooms()).toEqual(Object.keys(innWorld.rooms))
    rooms()
    here.world = grownInn
    expect(rooms()).toEqual(Object.keys(grownInn.rooms))
    rooms()
    expect(asked).toEqual([innWorld, grownInn])
  })
})
