import { describe, expect, it } from "vitest"
import { atOnce } from "@/src/sim/bits"
import { CONFIG } from "@/src/sim/config"
import { floorOf, layingFloor } from "@/src/sim/scurrying"
import { innWorld } from "@/src/sim/rooms"

function* counting(to: number) {
  let bits = 0
  while (bits < to) {
    bits += 1
    yield
  }
  return bits
}

describe("work that can be done bit by bit", () => {
  it("can be done at once too", () => {
    expect(atOnce(counting(3))).toBe(3)
  })
})

describe("the floor that animals go over", () => {
  it("can be laid ahead of time, in many bits, and is then there", () => {
    const world = { ...innWorld }
    const work = layingFloor(world, CONFIG)
    let bits = 0
    let step = work.next()
    while (!step.done) {
      bits += 1
      step = work.next()
    }
    expect(bits).toBeGreaterThan(20)
    expect(floorOf(world, CONFIG)).toBe(step.value)
    expect(step.value.cells).toEqual(floorOf(innWorld, CONFIG).cells)
    // And isn't laid again
    expect(layingFloor(world, CONFIG).next().done).toBe(true)
  })
})
