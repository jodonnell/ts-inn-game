import { Matrix4, Vector3 } from "three"
import { expect, it } from "vitest"
import { CHIMNEYS } from "@/src/outside/town/render/homeBlocks"
import { createSmoke } from "@/src/outside/town/render/homeSmoke"

it("rises from every chimney of the inn, and goes on doing so", () => {
  const corner = { x: 3, y: 50 }
  const smoke = createSmoke(corner)
  const puffs = (time: number) => {
    smoke.show(time, 1)
    return Array.from({ length: smoke.mesh.count }, (_, i) => {
      const at = new Matrix4()
      smoke.mesh.getMatrixAt(i, at)
      return new Vector3().setFromMatrixPosition(at)
    })
  }
  expect(CHIMNEYS.length).toBeGreaterThan(1)
  for (const time of [0, 7.3, 500])
    for (const { x, z, top } of CHIMNEYS) {
      const own = puffs(time).filter(
        (at) =>
          Math.abs(at.x - corner.x - x) < 2 &&
          Math.abs(at.z - corner.y - z) < 2,
      )
      expect(own.length).toBeGreaterThan(3)
      expect(Math.min(...own.map(({ y }) => y))).toBeGreaterThanOrEqual(top)
    }
  const [before, after] = [puffs(2), puffs(2.1)]
  const rising = after.filter((at, i) => at.y > before[i].y)
  expect(rising.length).toBeGreaterThan(after.length * 0.8)
  smoke.dispose()
})
