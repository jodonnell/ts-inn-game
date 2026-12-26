import { describe, expect, it } from "vitest"
import { Vector3 } from "three"
import {
  aimCamera,
  createCamera,
  toScreen,
  type View,
} from "@/src/shared/render/camera"
import { toSpace } from "@/src/shared/render/space"
import { innWorld } from "@/src/sim/rooms"

describe("a point of the inn on the screen", () => {
  /** Looking at the map's corner, with a pixel to a tile. */
  const view: View = {
    width: 800,
    height: 600,
    pixelsPerTile: 1,
    centre: { x: 0, y: 0 },
  }
  const half = Math.SQRT1_2

  it.each([
    ["the middle of the view", { x: 0, y: 0, z: 0 }, 0, 0],
    ["east, to the right and down", { x: 1, y: 0, z: 0 }, half, half / 2],
    ["south, to the left and down", { x: 0, y: 0, z: 1 }, -half, half / 2],
    ["above, straight up", { x: 0, y: 1, z: 0 }, 0, -Math.sqrt(3) / 2],
  ])("is right for %s", (_, point, right, down) => {
    const seen = toScreen(view, point)
    expect(seen.x).toBeCloseTo(400 + right, 9)
    expect(seen.y).toBeCloseTo(300 + down, 9)
  })

  it("goes by the zoom, and by what is in the middle", () => {
    const moved = { ...view, pixelsPerTile: 100, centre: { x: 2, y: 3 } }
    const seen = toScreen(moved, { x: 0, y: 0, z: 0 })
    expect(seen.x).toBeCloseTo(200, 9)
    expect(seen.y).toBeCloseTo(0, 9)
  })
})

describe("the three.js camera", () => {
  it.each<View>([
    { width: 800, height: 600, pixelsPerTile: 40, centre: { x: 0, y: 0 } },
    { width: 1920, height: 1080, pixelsPerTile: 75, centre: { x: 12, y: 9 } },
    { width: 390, height: 844, pixelsPerTile: 21.5, centre: { x: -8, y: 14 } },
    { width: 2560, height: 1080, pixelsPerTile: 60, centre: { x: 3.3, y: -2 } },
  ])("shows every point where toScreen has it: %o", (view) => {
    const camera = createCamera()
    // Aimed elsewhere first: nothing of that may remain.
    aimCamera(camera, { ...view, pixelsPerTile: 7, centre: { x: 50, y: 1 } })
    aimCamera(camera, view)
    for (const [x, y, z] of [
      [0, 0, 0],
      [3, 0, 7.5],
      [25, 2, 6],
      [0.25, 1.4, 17],
    ]) {
      const solid = new Vector3(x, y, z).project(camera)
      const seen = toScreen(view, { x, y, z })
      expect(((solid.x + 1) / 2) * view.width).toBeCloseTo(seen.x, 6)
      expect(((1 - solid.y) / 2) * view.height).toBeCloseTo(seen.y, 6)
    }
  })

  it("looks from the south-east and above, with nothing cut off", () => {
    const camera = createCamera()
    const depth = (x: number, y: number, z: number) =>
      new Vector3(x, y, z).project(camera).z
    expect(depth(1, 0, 0)).toBeLessThan(depth(0, 0, 0))
    expect(depth(0, 0, 1)).toBeLessThan(depth(0, 0, 0))
    expect(depth(0, 1, 0)).toBeLessThan(depth(0, 0, 0))

    for (const { width, height } of Object.values(innWorld.rooms)) {
      const { x, z } = toSpace({ x: width, y: height })
      for (const corner of [depth(0, 0, 0), depth(x, 5, z), depth(x, 0, 0)]) {
        expect(Math.abs(corner)).toBeLessThan(1)
      }
    }
  })
})
