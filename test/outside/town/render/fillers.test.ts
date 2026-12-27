import { Box3, MeshLambertMaterial, Vector3 } from "three"
import { expect, it } from "vitest"
import { createFillers } from "@/src/outside/town/render/fillers"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE, type Car } from "@/src/outside/town/sim/place"
import { TOWN } from "@/src/outside/town/sim/theMap"

/* What a car that has fuel is known by, and how it is got out. */

const cars = TOWN.cars!
const inTiles = ({ cap }: Car) => new Vector3(cap.x / TILE, 0.5, cap.y / TILE)
const view = () =>
  createFillers(new MeshLambertMaterial({ vertexColors: true }), cars)
type View = ReturnType<typeof view>
type Has = Readonly<Record<string, number>>
/** The boxes round all that is seen by this name, at that time. */
const seen = (all: View, name: string, has: Has | undefined, now = 30) => {
  all.show(has, now)
  all.group.updateMatrixWorld()
  const boxes: Box3[] = []
  all.group.traverseVisible((each) => {
    if (each.name === name) boxes.push(new Box3().setFromObject(each, true))
  })
  return boxes
}

it("has the filler of each car with fuel stand open, and of no other", () => {
  const all = view()
  expect(seen(all, "filler", undefined)).toEqual([])
  expect(seen(all, "filler", {})).toEqual([])
  const some = cars.slice(0, NIGHT.siphon.cars)
  const has = Object.fromEntries(some.map(({ id }) => [id, 0]))
  const boxes = seen(all, "filler", has)
  expect(boxes).toHaveLength(some.length)
  for (const [i, car] of some.entries())
    expect(boxes[i].distanceToPoint(inTiles(car))).toBeLessThan(0.2)
  expect(seen(all, "hose", has)).toEqual([])
})

/** What is seen by this name once so much has run out of a car, step by step. */
const after = (all: View, car: Car, ran: number, name = "hose") => {
  for (let i = 0; i < ran; i += 1) seen(all, name, { [car.id]: i }, 30 + i)
  return seen(all, name, { [car.id]: ran }, 30 + ran)
}

it("has the siphon lead from a car into a can beside it, while fuel runs", () => {
  for (const car of cars) {
    const all = view()
    const [hose, ...others] = after(all, car, 3)
    expect(others).toEqual([])
    expect(hose.distanceToPoint(inTiles(car)), car.id).toBeLessThan(0.1)
    const [can] = seen(all, "can", { [car.id]: 4 }, 34)
    const { x, z } = can.getCenter(new Vector3())
    const isIn =
      x > car.x / TILE &&
      x < (car.x + car.width) / TILE &&
      z > car.y / TILE &&
      z < (car.y + car.height) / TILE
    expect(isIn, car.id).toBe(false)
    expect(hose.intersectsBox(can)).toBe(true)
    // It is put away as soon as nobody holds it any more.
    expect(seen(all, "hose", { [car.id]: 4 }, 50)).toEqual([])
  }
})

it("has the handle of its pump go up and down", () => {
  const { stroke } = NIGHT.siphon
  const highAfter = (ran: number) =>
    after(view(), cars[0], ran, "handle")[0].max.y
  expect(highAfter(stroke)).toBeCloseTo(highAfter(2 * stroke))
  const by = highAfter(stroke) - highAfter(1.5 * stroke)
  expect(Math.abs(by)).toBeGreaterThan(0.08)
})
