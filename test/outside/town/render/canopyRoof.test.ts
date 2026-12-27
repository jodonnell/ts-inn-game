import { Triangle, Vector3 } from "three"
import { expect, it } from "vitest"
import { layOnCanopy } from "@/src/outside/town/render/canopyRoof"
import { buildHouse } from "@/src/outside/town/render/houses"
import { HOUSE_LOOKS } from "@/src/outside/town/render/looks"
import { createMason, type Mason } from "@/src/outside/town/render/mason"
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

/** All that one sees of it that is longer than two tiles: how wide it is, and how far it faces up */
const longOnes = (m: Mason) => {
  const shape = m.finish()!
  const { position } = shape.attributes
  const corners = Array.from(shape.index!.array)
  const all: { wide: number; up: number; high: number }[] = []
  for (let i = 0; i < corners.length; i += 3) {
    const at = [0, 1, 2].map((by) =>
      new Vector3().fromBufferAttribute(position, corners[i + by]),
    )
    const facing = new Triangle(at[0], at[1], at[2]).getNormal(new Vector3())
    // Not what only the moon sees, for its shadow
    if (facing.dot(TO_CAMERA) <= 0) continue
    const high = Math.min(...at.map(({ y }) => y))
    const [a, b, c] = at.map((each) => each.projectOnPlane(TO_CAMERA))
    const longest = Math.max(
      ...[a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)],
    )
    if (longest < 2) continue
    const wide = (2 * new Triangle(a, b, c).getArea()) / longest
    all.push({ wide, up: facing.y, high })
  }
  return all
}

it("has nothing long on it that sparkles as one walks by", () => {
  const canopy = planOf().houses.find(({ id }) => id === "canopy")!
  const m = createMason()
  layOnCanopy({ m }, canopy, 7)
  const all = longOnes(m)
  expect(all.length).toBeGreaterThan(50)
  for (const { wide, up } of all) {
    expect(wide, "seen in some pixels only").toBeGreaterThan(NARROW)
    // What faces up is spared by the lamps below the roof: see material.ts.
    expect(up, "lit through the roof").toBeGreaterThan(0.3)
  }
})

it.each(["canopy", "gasStation"] as const)(
  "has no edge about the roof of the %s that sparkles either",
  (id) => {
    const house = planOf().houses.find((each) => each.id === id)!
    const m = createMason()
    buildHouse({ m, shine: () => {}, sign: () => {} }, house, 0)
    const rim = longOnes(m).filter(
      ({ high }) => high > HOUSE_LOOKS[id].floors[0] + 0.05,
    )
    expect(rim.length).toBeGreaterThan(0)
    for (const { wide } of rim) expect(wide).toBeGreaterThan(NARROW)
  },
)
