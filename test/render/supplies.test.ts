import { describe, expect, it } from "vitest"
import { Box3, Mesh, Raycaster, Vector3 } from "three"
import { stockOf } from "@/src/render/supplies"

describe("the stock of the supply closet", () => {
  it.each(["linens", "towels"] as const)(
    "has %s that each look like one, not like a pile of several",
    (kind) => {
      for (const shape of stockOf(kind, { x: 3, z: 5, width: 1.5, depth: 1 })) {
        const { min, max } = new Box3().setFromObject(new Mesh(shape))
        const colors = shape.getAttribute("color")
        // Up its front, clear of its round edges, left of the middle and right of it
        for (const share of [0.3, 0.5, 0.7]) {
          const seen = Array.from({ length: 41 }, (_, i) => {
            const from = new Vector3(
              min.x + share * (max.x - min.x),
              min.y + (0.3 + (0.4 * i) / 40) * (max.y - min.y),
              max.z + 1,
            )
            const ray = new Raycaster(from, new Vector3(0, 0, -1))
            const hit = ray.intersectObject(new Mesh(shape)).at(0)
            if (!hit) return "a gap"
            const { a } = hit.face!
            const color = [colors.getX(a), colors.getY(a), colors.getZ(a)]
            return `${color.join()} at ${hit.point.z.toFixed(3)}`
          })
          expect(new Set(seen).size).toBe(1)
        }
      }
    },
  )
})
