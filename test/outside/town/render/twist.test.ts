// @vitest-environment jsdom
import { Mesh, Vector3, type Object3D } from "three"
import { expect, it } from "vitest"
import { createTownScene } from "@/src/outside/town/render/townScene"
import { partAt } from "@/src/outside/town/render/twist"
import {
  FIRST_SLOTS,
  TWISTED_TOWN,
  twistedId,
} from "@/src/outside/town/sim/map/twisted"
import { playedTownOf } from "@/src/outside/town/sim/theMap"

/* A town whose places change theirs, as it is drawn. */

const town = createTownScene(playedTownOf(twistedId(FIRST_SLOTS)), "en")
for (const each of town.build() ?? []) void each

/** The corners of all triangles in there, on the plan */
const trianglesIn = (group: Object3D) => {
  const found: Vector3[][] = []
  group.traverse((one) => {
    if (!(one instanceof Mesh) || !one.visible) return
    // Rain falls anywhere, and what covers a house goes with it as a whole.
    const { position, kind } = one.geometry.attributes
    if (!position || (!kind && one.frustumCulled)) return
    const { index } = one.geometry
    const many = index?.count ?? position.count
    for (let i = 0; i < many; i += 3)
      found.push(
        [i, i + 1, i + 2].map((at) =>
          new Vector3().fromBufferAttribute(position, index?.getX(at) ?? at),
        ),
      )
  })
  return found
}

it("never tears anything apart: each triangle goes with one place", () => {
  const twists = TWISTED_TOWN.twists!
  const triangles = trianglesIn(town.group)
  expect(triangles.length).toBeGreaterThan(10_000)
  const torn = new Set<string>()
  for (const corners of triangles) {
    const parts = new Set(corners.map(({ x, z }) => partAt(twists, x, z)))
    if (parts.size > 1)
      torn.add(
        corners
          .map(({ x, y, z }) => [x, y, z].map((n) => n.toFixed(1)).join(" "))
          .join(", ") + ` in ${[...parts].join(" and ")}`,
      )
  }
  expect([...torn].slice(0, 60)).toEqual([])
})
