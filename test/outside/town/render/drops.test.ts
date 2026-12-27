import { InstancedMesh, Matrix4, MeshLambertMaterial, Vector3 } from "three"
import { describe, expect, it } from "vitest"
import { createDrops, MOST_DROPS } from "@/src/outside/town/render/drops"
import type { Drop } from "@/src/outside/town/sim/drops"
import { TILE } from "@/src/outside/town/sim/place"

/** What lies on the ground, by its name, and in which tile each is. */
const shown = (drops: Readonly<Record<string, Drop>> | undefined) => {
  const all = createDrops(new MeshLambertMaterial({ vertexColors: true }))
  all.show(drops, { x: 0, z: 0 }, 30)
  const at: Record<string, number[][]> = {}
  all.group.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh) || !mesh.visible) return
    at[mesh.name] = Array.from({ length: mesh.count }, (_, i) => {
      const matrix = new Matrix4()
      mesh.getMatrixAt(i, matrix)
      const { x, z } = new Vector3().setFromMatrixPosition(matrix)
      return [Math.round(x), Math.round(z)]
    })
  })
  return at
}
const drop = (x: number, y: number, what: Drop["what"]): Drop => ({
  ...{ x: x * TILE, y: y * TILE, what },
})

describe("what those with a handgun dropped", () => {
  it("lies there in a light, and rounds look like nothing else", () => {
    const at = shown({
      one: drop(4, 5, "cartridges"),
      two: drop(9, 2, "money"),
      three: drop(1, 2, "shells"),
    })
    expect(at.rounds).toEqual([
      [1, 2],
      [4, 5],
    ])
    expect(at.parcel).toEqual([[9, 2]])
    expect(at.light).toHaveLength(3)
  })

  it("isn't there if nobody dropped any", () => {
    expect(shown(undefined)).toEqual({})
  })

  it("is shown where one is, if there is too much of it", () => {
    const many = Array.from({ length: MOST_DROPS + 9 }, (_, i) => [
      `d${i}`,
      drop(MOST_DROPS + 9 - i, 0, "cartridges"),
    ])
    const at = shown(Object.fromEntries(many) as Record<string, Drop>)
    expect(at.rounds).toHaveLength(MOST_DROPS)
    expect(at.rounds).toContainEqual([1, 0])
  })
})
