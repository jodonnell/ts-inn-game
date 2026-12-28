import { Box3, MeshBasicMaterial, Matrix4, type Mesh } from "three"
import { describe, expect, it } from "vitest"
import { CHIMNEYS } from "@/src/outside/town/render/homeBlocks"
import { createHomeParts } from "@/src/outside/town/render/homeParts"
import { createSmoke } from "@/src/outside/town/render/homeSmoke"
import {
  LAKESIDE_THINGS,
  PART_IDS,
  WINGS,
  type PartId,
} from "@/src/outside/town/sim/map/lakeside"

/* What the inn has only bought later: firs stand there until then. */

const corner = { x: 4, y: 30 }
const wingsOf = (part: PartId) => WINGS.filter((wing) => wing.part === part)
const made = () => {
  const material = new MeshBasicMaterial()
  const parts = createHomeParts(corner, {
    ...{ inn: material, dark: new MeshBasicMaterial(), woods: material },
  })
  for (const each of parts.build()) void each
  return parts
}
const shownOf = ({ group }: ReturnType<typeof made>, name: string) =>
  group.children.filter((each) => each.name === name && each.visible)

describe("a part of the inn that can be bought", () => {
  const parts = made()

  /** Those that stand on the ground: what is on top of another has no firs under it. */
  const onGround = PART_IDS.filter((part) =>
    wingsOf(part).some(({ isUpstairs }) => !isUpstairs),
  )
  it.each(onGround)("is all firs until then, as with the %s", (part) => {
    parts.stand((each) => each !== part)
    expect(shownOf(parts, `inn: ${part}`)).toEqual([])
    const firs = shownOf(parts, `firs: ${part}`)
    expect(firs.length).toBeGreaterThan(0)
    const box = new Box3()
    for (const each of firs) box.expandByObject(each)
    expect(box.max.y).toBeGreaterThan(2)
    parts.stand(() => true)
    expect(shownOf(parts, `firs: ${part}`)).toEqual([])
    expect(shownOf(parts, `inn: ${part}`)).toHaveLength(1)
  })

  it.each(PART_IDS)("stands where the map has it, as the %s does", (part) => {
    parts.stand(() => true)
    const box = new Box3().setFromObject(shownOf(parts, `inn: ${part}`)[0])
    const wings = wingsOf(part)
    const from = corner.x + Math.min(...wings.map(({ x }) => x))
    const to = corner.x + Math.max(...wings.map(({ x, width }) => x + width))
    expect(Math.abs(box.min.x - from)).toBeLessThan(1)
    expect(Math.abs(box.max.x - to)).toBeLessThan(1)
  })

  it("has its floor above stand on the wing, higher than all of that", () => {
    parts.stand(() => true)
    const [wing, floor] = (["eastWing", "secondFloor"] as const).map((part) =>
      new Box3().setFromObject(shownOf(parts, `inn: ${part}`)[0]),
    )
    expect(floor.max.y).toBeGreaterThan(wing.max.y + 1)
    // Its windows are up there too.
    const lit = parts.lamps().filter(({ y }) => y > 2.5)
    expect(lit.length).toBeGreaterThan(4)
    parts.stand((part) => part !== "secondFloor")
    expect(parts.lamps().filter(({ y }) => y > 2.5)).toEqual([])
  })

  it("has lamps in its windows only once it is there", () => {
    parts.stand(() => false)
    expect(parts.lamps()).toEqual([])
    parts.stand((part) => part === "bar")
    const bar = wingsOf("bar")[0]
    const lamps = parts.lamps()
    expect(lamps.length).toBeGreaterThan(0)
    for (const { x } of lamps) expect(x).toBeGreaterThan(corner.x + bar.x - 1)
  })

  it("is as dark as it is empty where nothing in it is lit yet", () => {
    parts.stand(() => true)
    const [lit] = shownOf(parts, "inn: eastWing") as Mesh[]
    const [bright, many] = [lit.material, parts.lamps().length]
    expect(
      parts.stand(
        () => true,
        (part) => part !== "eastWing",
      ),
    ).toBe(true)
    const [dark] = shownOf(parts, "inn: eastWing") as Mesh[]
    expect(dark.material).not.toBe(bright)
    expect(parts.lamps().length).toBeLessThan(many)
    parts.stand(() => true)
    expect(dark.material).toBe(bright)
    expect(parts.lamps()).toHaveLength(many)
  })

  it("says whether anything has changed", () => {
    parts.stand(() => true)
    expect(parts.stand(() => true)).toBe(false)
    expect(parts.stand((part) => part !== "bar")).toBe(true)
  })
})

it("has no smoke from ovens that aren't there", () => {
  const smoke = createSmoke(corner)
  const { x, z } = CHIMNEYS.find(({ part }) => part === "kitchen")!
  const puffs = (isBuilt: (part: PartId) => boolean) => {
    smoke.show(3, 1, isBuilt)
    return Array.from({ length: smoke.mesh.count }, (_, i) => {
      const at = new Matrix4()
      smoke.mesh.getMatrixAt(i, at)
      return at.elements
    }).filter(
      (at) =>
        at[0] > 0 &&
        Math.abs(at[12] - corner.x - x) < 2 &&
        Math.abs(at[14] - corner.y - z) < 2,
    ).length
  }
  expect(puffs(() => true)).toBeGreaterThan(3)
  expect(puffs((part) => part !== "kitchen")).toBe(0)
  smoke.dispose()
})

it("has nothing of the map in its place, which would stand in it once it is bought", () => {
  const inside = LAKESIDE_THINGS.filter(({ x, y, width, depth }) =>
    WINGS.some(
      (wing) =>
        wing.part &&
        x + width > wing.x &&
        x < wing.x + wing.width &&
        y + depth > wing.y &&
        y < wing.y + wing.depth,
    ),
  )
  expect(inside).toEqual([])
})
