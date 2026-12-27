import { Triangle, Vector3 } from "three"
import { expect, it } from "vitest"
import { layOnCanopy } from "@/src/outside/town/render/canopyRoof"
import { HOUSE_LOOKS } from "@/src/outside/town/render/looks"
import { createMason } from "@/src/outside/town/render/mason"
import { planOf } from "@/src/outside/town/sim/map/plans"

const TO_CAMERA = new Vector3(0.4545, 0.766, 0.4545).normalize()
/** What is narrower, in tiles as one sees it, is about a pixel wide or less. */
const NARROW = 0.025

it("has things lie on the canopy, none beyond its edge, that go away with it", () => {
  const canopy = planOf().houses.find(({ id }) => id === "canopy")!
  const part = 7
  const m = createMason()
  layOnCanopy({ m }, canopy, part)
  const { position, kind } = m.finish()!.attributes
  expect(position.count).toBeGreaterThan(100)
  const roof = HOUSE_LOOKS.canopy.floors[0]
  for (let i = 0; i < position.count; i += 1) {
    expect(kind.getZ(i)).toBe(part)
    expect(position.getY(i)).toBeGreaterThanOrEqual(roof)
    expect(position.getX(i)).toBeGreaterThan(canopy.x)
    expect(position.getX(i)).toBeLessThan(canopy.x + canopy.width)
    expect(position.getZ(i)).toBeGreaterThan(canopy.y)
    expect(position.getZ(i)).toBeLessThan(canopy.y + canopy.depth)
  }
})

it("has nothing long on it that sparkles as one walks by", () => {
  const canopy = planOf().houses.find(({ id }) => id === "canopy")!
  const m = createMason()
  layOnCanopy({ m }, canopy, 7)
  const shape = m.finish()!
  const { position } = shape.attributes
  const corners = Array.from(shape.index!.array)
  let long = 0
  for (let i = 0; i < corners.length; i += 3) {
    const at = [0, 1, 2].map((by) =>
      new Vector3().fromBufferAttribute(position, corners[i + by]),
    )
    const facing = new Triangle(at[0], at[1], at[2]).getNormal(new Vector3())
    // Not what only the moon sees, for its shadow
    if (facing.dot(TO_CAMERA) <= 0) continue
    const [a, b, c] = at.map((each) => each.projectOnPlane(TO_CAMERA))
    const longest = Math.max(
      ...[a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)],
    )
    if (longest < 2) continue
    long += 1
    const wide = (2 * new Triangle(a, b, c).getArea()) / longest
    expect(wide, "seen in some pixels only").toBeGreaterThan(NARROW)
    // What faces up is spared by the lamps below the roof: see material.ts.
    expect(facing.y, "lit through the roof").toBeGreaterThan(0.3)
  }
  expect(long).toBeGreaterThan(50)
})
