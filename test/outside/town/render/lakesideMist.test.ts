import { Matrix4, Vector3 } from "three"
import { expect, it } from "vitest"
import { sceneryOf } from "@/src/outside/town/render/scenery"
import { createMist } from "@/src/outside/town/render/lakesideMist"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import { lakesideAt } from "@/src/outside/town/sim/map/lakeside"

const corner = { x: 4, y: 30 }
const { places, water, starts } = lakesideAt(corner)

it("lies low over the lake and in the woods, drifts, and leaves the front door clear", () => {
  const mist = createMist(corner, [])
  const banks = (time: number) => {
    mist.show(time, 1)
    return Array.from({ length: mist.mesh.count }, (_, i) => {
      const at = new Matrix4()
      mist.mesh.getMatrixAt(i, at)
      return {
        at: new Vector3().setFromMatrixPosition(at),
        wide: new Vector3().setFromMatrixScale(at).x,
      }
    })
  }
  for (const time of [0, 40, 900]) {
    const all = banks(time).map(({ at }) => ({ x: at.x, y: at.z }))
    expect(all.some((at) => water.some((each) => isInPiece(each, at)))).toBe(
      true,
    )
    for (const id of ["westWoods", "eastWoods"]) {
      const { area } = places.find((place) => place.id === id)!
      expect(
        all.some((at) => isInPiece(area, at)),
        id,
      ).toBe(true)
    }
    for (const { at, wide } of banks(time)) {
      expect(at.y).toBeLessThan(1.2)
      for (const { x, y } of starts)
        expect(Math.hypot(at.x - x, at.z - y)).toBeGreaterThan(wide)
    }
  }
  expect(banks(3)[0].at.x).not.toBe(banks(5)[0].at.x)
  mist.dispose()
})

it("lies in the rest of the forest too, but in no house", () => {
  const { houses, places } = ROADSIDE
  const { area } = places.find(({ id }) => id === "forest")!
  const mist = createMist(
    ROADSIDE.lakeside,
    sceneryOf(ROADSIDE).mistyWoods ?? [],
  )
  mist.show(12, 1)
  const at = new Matrix4()
  const all = Array.from({ length: mist.mesh.count }, (_, i) => {
    mist.mesh.getMatrixAt(i, at)
    const { x, z } = new Vector3().setFromMatrixPosition(at)
    return { x, y: z }
  })
  expect(all.filter((each) => isInPiece(area, each)).length).toBeGreaterThan(9)
  for (const house of houses)
    expect(
      all.some((each) => isInPiece(house, each)),
      house.id,
    ).toBe(false)
  mist.dispose()
})

it("lies in what other woods it is told of as well", () => {
  const woods = { x: 200, y: 10, width: 30, depth: 20 }
  const mist = createMist(corner, [woods])
  mist.show(3, 1)
  const about = { x: 197, y: 8, width: 36, depth: 24 }
  const there = Array.from({ length: mist.mesh.count }, (_, i) => {
    const place = new Matrix4()
    mist.mesh.getMatrixAt(i, place)
    const { x, z } = new Vector3().setFromMatrixPosition(place)
    return isInPiece(about, { x, y: z })
  })
  expect(there.filter(Boolean).length).toBeGreaterThan(3)
  mist.dispose()
})
