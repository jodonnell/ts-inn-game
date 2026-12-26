import { Vector3 } from "three"
import { expect, it } from "vitest"
import {
  aimYardCamera,
  createYardCamera,
  spotIn,
  yardToScreen,
  type YardView,
} from "@/src/outside/combat/render/yard/camera"

const view: YardView = {
  ...{ width: 1000, height: 600, pixelsPerTile: 40 },
  middle: { x: 7, z: 9 },
}

it("has its middle in the middle, north-west up and north-east to the right", () => {
  expect(yardToScreen(view, { x: 7, y: 0, z: 9 })).toEqual({ x: 500, y: 300 })
  const up = yardToScreen(view, { x: 6, y: 0, z: 8 })
  expect(up.x).toBeCloseTo(500)
  expect(up.y).toBeLessThan(300)
  const right = yardToScreen(view, { x: 8, y: 0, z: 8 })
  expect(right.x).toBeGreaterThan(500)
  expect(right.y).toBeCloseTo(300)
})

it("finds the place at some height that a spot of the window shows", () => {
  for (const place of [
    { x: 3, y: 0, z: 4 },
    { x: 12, y: 0.6, z: 5 },
  ]) {
    const found = spotIn(view, yardToScreen(view, place), place.y)
    expect(found.x).toBeCloseTo(place.x)
    expect(found.z).toBeCloseTo(place.z)
  }
})

it("is what the camera draws", () => {
  const camera = createYardCamera()
  aimYardCamera(camera, view)
  const place = { x: 3, y: 1, z: 11 }
  const drawn = new Vector3(place.x, place.y, place.z).project(camera)
  const { x, y } = yardToScreen(view, place)
  expect(((drawn.x + 1) / 2) * view.width).toBeCloseTo(x)
  expect(((1 - drawn.y) / 2) * view.height).toBeCloseTo(y)
  expect(Math.abs(drawn.z)).toBeLessThan(1)
})
