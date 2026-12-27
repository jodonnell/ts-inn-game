import { Box3, MeshLambertMaterial } from "three"
import { expect, it } from "vitest"
import { createFillers } from "@/src/outside/town/render/fillers"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE } from "@/src/outside/town/sim/place"
import { TOWN } from "@/src/outside/town/sim/theMap"

/* What a car that has fuel is known by. */

const cars = TOWN.cars!
const all = createFillers(new MeshLambertMaterial({ vertexColors: true }), cars)
const shown = (has: Readonly<Record<string, number>> | undefined) => {
  all.show(has, 30)
  all.group.updateMatrixWorld()
  const boxes: Box3[] = []
  all.group.traverseVisible((each) => {
    if (each.name === "hose") boxes.push(new Box3().setFromObject(each, true))
  })
  return boxes
}

it("has a hose and a can at the filler of each car with fuel, and of no other", () => {
  expect(shown(undefined)).toEqual([])
  expect(shown({})).toEqual([])
  const some = cars.slice(0, NIGHT.siphon.cars)
  const boxes = shown(Object.fromEntries(some.map(({ id }) => [id, 0])))
  expect(boxes).toHaveLength(some.length)
  for (const [i, { cap }] of some.entries()) {
    const { min, max } = boxes[i]
    expect(cap.x / TILE).toBeGreaterThan(min.x - 0.1)
    expect(cap.x / TILE).toBeLessThan(max.x + 0.1)
    expect(cap.y / TILE).toBeGreaterThan(min.z - 0.1)
    expect(cap.y / TILE).toBeLessThan(max.z + 0.1)
  }
})

it("lies beside its car, and not in it", () => {
  for (const { id, x, y, width, height } of cars) {
    const [{ min, max }] = shown({ [id]: 0 })
    const [middleX, middleZ] = [(min.x + max.x) / 2, (min.z + max.z) / 2]
    const isIn =
      middleX > x / TILE &&
      middleX < (x + width) / TILE &&
      middleZ > y / TILE &&
      middleZ < (y + height) / TILE
    expect(isIn, id).toBe(false)
  }
})
