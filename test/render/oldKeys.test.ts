import { Box3, type BufferAttribute } from "three"
import { expect, it } from "vitest"
import { RUG_HEIGHT } from "@/src/render/rugs"
import { oldKeyShape } from "@/src/render/oldKeys"
import { CONFIG } from "@/src/sim/config"
import { OLD_KEYS } from "@/src/sim/oldKeys"

const { width, height } = CONFIG.lockedIn.keySize

it.each(OLD_KEYS)("draws the %s as large as it can be reached", (id) => {
  const places = oldKeyShape(id).getAttribute("position") as BufferAttribute
  const { min, max } = new Box3().setFromBufferAttribute(places)
  for (const [low, high, size] of [
    [min.x, max.x, width / CONFIG.unitsPerTile],
    [min.z, max.z, height / CONFIG.unitsPerTile],
  ]) {
    expect(low).toBeGreaterThanOrEqual(-size / 2)
    expect(high).toBeLessThanOrEqual(size / 2)
    expect(high - low).toBeGreaterThan(0.75 * size)
  }
  expect(min.y).toBeGreaterThanOrEqual(RUG_HEIGHT)
  expect(max.y).toBeLessThan(0.3)
  expect(places.count / 3).toBeLessThan(1500)
})
