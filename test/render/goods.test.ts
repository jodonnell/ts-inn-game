import { Box3, type BufferAttribute } from "three"
import { expect, it } from "vitest"
import { goodShape } from "@/src/render/goods"
import { CONFIG } from "@/src/sim/config"
import { GOODS } from "@/src/sim/goods"

it.each(GOODS.map(({ kind }) => kind))(
  "has a good thing stand on the floor, on about as much as it takes up: %s",
  (kind) => {
    const shape = goodShape(kind)
    const { min, max } = new Box3().setFromBufferAttribute(
      shape.getAttribute("position") as BufferAttribute,
    )
    const { width, height } = CONFIG.goodSize
    expect(min.y).toBeCloseTo(0, 1)
    // High enough to be seen past a settee, and low enough to be carried
    expect(max.y).toBeGreaterThan(0.45)
    expect(max.y).toBeLessThan(0.8)
    const wide = (1.3 * width) / CONFIG.unitsPerTile
    const deep = (1.7 * height) / CONFIG.unitsPerTile
    expect(max.x - min.x).toBeLessThan(wide)
    expect(max.z - min.z).toBeLessThan(deep)
  },
)
