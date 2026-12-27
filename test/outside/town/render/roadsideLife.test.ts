import { Box3, Material, Matrix4, Vector3, type InstancedMesh } from "three"
import { expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import type { Mason } from "@/src/outside/town/render/mason"
import { createRoadsideLife } from "@/src/outside/town/render/roadsideLife"
import { planOf } from "@/src/outside/town/sim/map/plans"
import { isInPiece } from "@/src/outside/town/sim/map/places"

const plan = planOf()
const toolsOf = (m: Mason): Tools => ({ m, shine() {}, sign() {} })
const life = createRoadsideLife(new Material(), toolsOf)
const showAt = (time: number, day = 0) =>
  life.show({
    ...{ time, passed: 0.05, wind: 1, day, middle: { x: 40, z: 20 } },
    ...{ players: [], gone: new Float32Array(48) },
  })
const named = (name: string) => life.group.getObjectByName(name)!
const placesOf = (name: string) => {
  const mesh = named(name) as InstancedMesh
  return Array.from({ length: mesh.count }, (_, i) => {
    const place = new Matrix4()
    mesh.getMatrixAt(i, place)
    return new Vector3().setFromMatrixPosition(place)
  })
}
const about = ({ x, y, width, depth }: (typeof plan.houses)[number]) => ({
  ...{ x: x - 1, y: y - 1, width: width + 2, depth: depth + 2 },
})
const houseOf = (id: string) => plan.houses.find((each) => each.id === id)!

it("has the fan of the diner turn, and steam over what nobody drinks there", () => {
  const diner = about(houseOf("diner"))
  showAt(1)
  const before = named("fan").rotation.y
  const { x, z } = named("fan").position
  expect(isInPiece(diner, { x, y: z })).toBe(true)
  const cups = placesOf("steam")
  expect(cups.length).toBeGreaterThan(5)
  for (const at of cups)
    expect(isInPiece(diner, { x: at.x, y: at.z })).toBe(true)
  showAt(1.4)
  expect(named("fan").rotation.y).not.toBe(before)
  expect(placesOf("steam")[0].y).not.toBe(cups[0].y)
})

it("has moths about the cold light over the pumps", () => {
  const canopy = about(houseOf("canopy"))
  for (const time of [0, 7.3, 200]) {
    showAt(time)
    for (const at of placesOf("moths"))
      expect(isInPiece(canopy, { x: at.x, y: at.z })).toBe(true)
  }
})

it("has fewer and fewer of the moths to be seen as it gets light, and none by day", () => {
  const { material } = named("moths") as InstancedMesh
  const seen = [0, 0.4, 1].map((day) => {
    showAt(3, day)
    return (material as Material).opacity
  })
  expect(seen[1]).toBeLessThan(seen[0])
  expect(seen[1]).toBeGreaterThan(0)
  expect(seen[2]).toBe(0)
  showAt(3)
  expect((material as Material).opacity).toBe(seen[0])
})

it("has a traffic light swing over the crossing, high over who walks there", () => {
  const swings = [0, 0.7, 1.9].map((time) => {
    showAt(time)
    life.group.updateMatrixWorld(true)
    expect(
      new Box3().setFromObject(named("traffic light")).min.y,
    ).toBeGreaterThan(2.5)
    return named("traffic light").rotation.z
  })
  expect(new Set(swings).size).toBe(3)
})
