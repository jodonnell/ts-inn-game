import { Mesh, MeshLambertMaterial, Vector3 } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createCar } from "@/src/game/render/spotter/ways"
import { isLit } from "@/src/game/sim/spotter/car"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { Car, SpotterState } from "@/src/game/sim/spotter/state"
import { along, TURN } from "@/src/outside/combat/sim/yard/geometry"
import { TILE } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"
import { at, by, HERE, NEXT } from "../sim/spotter/driving"

/* The light of the car, by which one has to see where it sees. */

const { sees, tells } = HUNT.car
const material = new MeshLambertMaterial()
let car: ReturnType<typeof createCar>
beforeAll(() => {
  car = createCar(material)
})
afterAll(() => {
  car.dispose()
  material.dispose()
})

const shown = (more: Partial<Car>): SpotterState => {
  const place = by(HERE, 4)
  const drives = { ...place, way: 0, from: HERE, to: NEXT, came: 1, ...more }
  const state = at(HERE, { car: drives })
  car.show(at(HERE, { car: null }), 1)
  car.show(state, 10)
  return state
}
const lightOf = (name: string) => car.group.getObjectByName(name) as Mesh
/** The corners of its triangles on the ground, in tiles. */
const cornersOf = (light: Mesh): readonly Vector3[] => {
  light.updateWorldMatrix(true, false)
  const places = light.geometry.getAttribute("position")
  return Array.from(light.geometry.index!.array, (i) =>
    new Vector3()
      .fromBufferAttribute(places, i)
      .applyMatrix4(light.matrixWorld),
  )
}
const isOver = (corners: readonly Vector3[], { x, y }: Point): boolean => {
  const [px, pz] = [x / TILE, y / TILE]
  for (let i = 0; i < corners.length; i += 3) {
    const signs = [0, 1, 2].map((each) => {
      const [a, b] = [corners[i + each], corners[i + ((each + 1) % 3)]]
      return (b.x - a.x) * (pz - a.z) - (b.z - a.z) * (px - a.x)
    })
    if (signs.every((each) => each >= 0) || signs.every((each) => each <= 0))
      return true
  }
  return false
}

it("lights the ground where it sees, and leaves it dark behind what one can hide behind", () => {
  // Along the lane, and into the trees beside it as it looks after somebody
  const aims = [0, TURN / 12, -TURN / 12]
  let [lit, dark, wrong] = [0, 0, 0]
  for (const aim of aims) {
    const stops = { since: 1, at: HERE, aim }
    const state = shown(aim ? { stops } : {})
    const corners = cornersOf(lightOf("headlights"))
    for (let far = 3; far < sees.far / TILE + 4; far += 0.7)
      for (let side = -1.3; side <= 1.3; side += 0.1) {
        const off = along(
          (aim + side * sees.half + TURN) % TURN,
          Math.round(far * TILE),
        )
        const place = {
          x: state.hunt.car!.x + off.x,
          y: state.hunt.car!.y + off.y,
        }
        const is = isLit(state, place)
        if (is) lit += 1
        else dark += 1
        if (is !== isOver(corners, place)) wrong += 1
      }
  }
  expect(lit).toBeGreaterThan(100)
  expect(dark).toBeGreaterThan(300)
  // Only right at the edges of shadows
  expect(wrong / (lit + dark)).toBeLessThan(0.05)
})

it("glows through the trees as far away as it is heard", () => {
  const state = shown({})
  const glow = cornersOf(lightOf("glow"))
  const furthest = Math.max(
    ...glow.map(({ x }) => x * TILE - state.hunt.car!.x),
  )
  expect(furthest).toBeGreaterThanOrEqual(tells * 0.99)
})

it("is made of few triangles", () => {
  let [triangles, meshes] = [0, 0]
  shown({})
  car.group.traverse((each) => {
    if (!(each instanceof Mesh)) return
    const { index, attributes } = each.geometry
    triangles += (index ? index.count : attributes.position.count) / 3
    meshes += 1
  })
  expect(triangles).toBeLessThan(3000)
  expect(meshes).toBeLessThan(10)
})
