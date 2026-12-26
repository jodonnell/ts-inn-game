import { describe, expect, it } from "vitest"
import { Box3, Color, Vector3 } from "three"
import { COFFEE, coffeeMachine, CUPS, cupsBoard } from "@/src/render/coffee"
import { join } from "@/src/shared/render/shapes"
import { NO_COFFEE } from "@/src/render/signs"
import { CONFIG } from "@/src/sim/config"

/** Between the pot and the beans on top */
const POT_BELOW = 0.8
const area = { x: 3, z: 5, width: 1, depth: 1 }
const build = (share: number) => {
  const shape = join(coffeeMachine(area, share))
  const places = shape.getAttribute("position")
  const colors = shape.getAttribute("color")
  const coffee = new Color(COFFEE)
  const corners = Array.from({ length: places.count }, (_, i) => ({
    at: new Vector3().fromBufferAttribute(places as never, i),
    isCoffee: Math.abs(colors.getX(i) - coffee.r) < 1e-6,
  }))
  return {
    corners,
    box: new Box3().setFromPoints(corners.map(({ at }) => at)),
  }
}

describe("the coffee machine", () => {
  it.each([
    ["empty", 0],
    ["half full", 0.5],
    ["full", 1],
  ])("stands on the floor in its place when %s", (_, share) => {
    const { box, corners } = build(share)
    expect(box.min.y).toBeCloseTo(0)
    // No higher than people
    expect(box.max.y).toBeLessThan(1.43)
    expect(box.min.x).toBeGreaterThanOrEqual(area.x)
    expect(box.max.x).toBeLessThanOrEqual(area.x + area.width)
    expect(box.min.z).toBeGreaterThanOrEqual(area.z)
    expect(box.max.z).toBeLessThanOrEqual(area.z + area.depth)
    expect(corners.length / 3).toBeLessThan(2200)
  })

  it("has a sign standing before it, as wide as its cupboard, only while it is empty", () => {
    const red = new Color(NO_COFFEE)
    const signOf = (share: number) => {
      const shape = join(coffeeMachine(area, share))
      const places = shape.getAttribute("position")
      const colors = shape.getAttribute("color")
      return Array.from({ length: places.count }, (_, i) => i)
        .filter((i) => Math.abs(colors.getX(i) - red.r) < 1e-6)
        .map((i) => new Vector3().fromBufferAttribute(places as never, i))
    }
    expect([0.25, 0.5, 1].flatMap(signOf)).toEqual([])
    const size = new Box3().setFromPoints(signOf(0)).getSize(new Vector3())
    expect(size.x).toBeGreaterThan(0.9 * area.width)
    expect(size.y).toBeGreaterThan(0.7)
  })

  it("has coffee in it only when it is not empty", () => {
    const [empty, full] = [build(0), build(1)]
    expect(empty.corners.some(({ isCoffee }) => isCoffee)).toBe(false)
    expect(full.corners.some(({ isCoffee }) => isCoffee)).toBe(true)
  })

  it("has its coffee stand lower the less there is", () => {
    /** How high it stands in the pot, which is below the beans. */
    const levelAt = (share: number) => {
      const heights = build(share)
        .corners.filter(({ isCoffee, at }) => isCoffee && at.y < POT_BELOW)
        .map(({ at }) => at.y)
      return Math.max(...heights)
    }
    const levels = [0.25, 0.5, 0.75, 1].map(levelAt)
    for (const [i, level] of levels.entries())
      if (i > 0) expect(level).toBeGreaterThan(levels[i - 1] + 0.01)
  })
})

describe("the board that says how many cups are left", () => {
  const cornersOf = (left: number, holds: number, color?: number) => {
    const shape = join(cupsBoard(area, left, holds))
    const places = shape.getAttribute("position")
    const colors = shape.getAttribute("color")
    const wanted = color === undefined ? null : new Color(color)
    return Array.from({ length: places.count }, (_, i) => i)
      .filter((i) => !wanted || Math.abs(colors.getX(i) - wanted.r) < 1e-6)
      .map((i) => new Vector3().fromBufferAttribute(places as never, i))
  }
  const { coffee, innShop } = CONFIG

  it.each([coffee.holds, innShop.bigCoffeeMachine.holds])(
    "has a dark cup for each that is left of %i, and a pale one for each gone",
    (holds) => {
      const each = cornersOf(1, holds, CUPS.left).length
      expect(each).toBeGreaterThan(0)
      for (let left = 1; left <= holds; left += 1) {
        expect(cornersOf(left, holds, CUPS.left)).toHaveLength(left * each)
        const gone = cornersOf(left, holds, CUPS.gone)
        expect(gone).toHaveLength((holds - left) * each)
      }
    },
  )

  it.each([coffee.holds, innShop.bigCoffeeMachine.holds])(
    "stands before the machine, with room for %i",
    (holds) => {
      const board = new Box3().setFromPoints(cornersOf(holds, holds))
      const machine = build(1).box
      expect(board.max.z).toBeGreaterThan(machine.max.z)
      expect(board.max.z).toBeLessThanOrEqual(area.z + area.depth)
      expect(board.min.x).toBeGreaterThanOrEqual(area.x)
      expect(board.max.x).toBeLessThanOrEqual(area.x + area.width)
      expect(board.min.y).toBeGreaterThanOrEqual(0)
      // No higher than the machine
      expect(board.max.y).toBeLessThan(machine.max.y)
      const cups = new Box3().setFromPoints(cornersOf(holds, holds, CUPS.left))
      expect(board.containsBox(cups)).toBe(true)
    },
  )
})
