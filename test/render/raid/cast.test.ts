import { Mesh, MeshLambertMaterial, type Object3D } from "three"
import { expect, it } from "vitest"
import { createCast } from "@/src/render/yard/cast"
import { runner } from "../../sim/yard/play"
import { shadersOf } from "../shadersOf"

const isDrawn = (each: Object3D | null): boolean =>
  !each || (each.visible && isDrawn(each.parent))

it("draws who fades out in part, with no other shader, and then not at all", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([["ann"], true] as const),
  )
  const foe = runner(3200, 3200)
  const at = { x: 1, y: 0, z: 1 }
  const bodies = () => {
    let many = 0
    cast.group.traverse((each) => {
      if (each instanceof Mesh && each.name === "somebody" && isDrawn(each))
        many += 1
    })
    return many
  }
  const before = bodies()
  const show = (shown: number) => {
    cast.begin({ one: foe })
    if (shown > 0) cast.showFoe("one", foe, at, 1, 0.016, 10, 10, shown)
    else cast.hide("one")
    cast.end()
  }
  show(1)
  expect(bodies()).toBe(before + 1)
  const shaders = shadersOf(cast.group)
  show(0.5)
  expect(bodies()).toBe(before + 1)
  expect(shadersOf(cast.group)).toEqual(shaders)
  show(0)
  expect(bodies()).toBe(before)
})
