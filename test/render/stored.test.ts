import { describe, expect, it } from "vitest"
import { Color, Mesh, Raycaster, Vector3 } from "three"
import { areaOf } from "@/src/render/areas"
import { FRESH } from "@/src/render/doorBoards"
import { furnitureShapes } from "@/src/render/furniture"
import { PATTERNS } from "@/src/shared/render/patterns"
import { join } from "@/src/shared/render/shapes"
import { CONFIG } from "@/src/sim/config"
import { tallInn } from "../sim/tallInn"

/* What is stored on the topmost floor, where the next stairs would begin. */

const place = Object.values(tallInn.rooms)
  .flatMap(({ furniture }) => furniture)
  .find(({ kind }) => kind === "stored")!
const area = areaOf(place, CONFIG)
const shape = join(furnitureShapes("stored", area, "worn"))
const [places, colors, surface] = ["position", "color", "surface"].map((name) =>
  shape.getAttribute(name),
)

/** What a corner of it is of: only the sheets are plain, matt and pale. */
const cornerAt = (i: number) => {
  const { r, g, b } = new Color().fromBufferAttribute(colors, i)
  const pattern = PATTERNS[surface.getZ(i)]
  return {
    at: new Vector3().fromBufferAttribute(places, i),
    pattern,
    color: { r, g, b },
    light: Math.max(r, g, b),
    isSheet:
      pattern === "plain" &&
      surface.getW(i) < 0.1 &&
      Math.min(r, g, b) > 0.2 &&
      Math.max(r, g, b) < 1.6 * Math.min(r, g, b),
  }
}
const corners = Array.from({ length: places.count }, (_, i) => cornerAt(i))
const sheets = corners.filter(({ isSheet }) => isSheet)
const others = corners.filter(({ isSheet }) => !isSheet)

/** The first thing on the way from a point, and how far away it is. */
const hitFrom = (from: Vector3, way: Vector3) => {
  const [hit] = new Raycaster(from, way).intersectObject(new Mesh(shape))
  return hit && { ...cornerAt(hit.face!.a), distance: hit.distance }
}

describe("the old furniture that is stored", () => {
  it("is under sheets that are off-white and dusty, not bright", () => {
    expect(sheets.length).toBeGreaterThan(0.3 * corners.length)
    for (const { light } of sheets) expect(light).toBeLessThan(0.75)
  })

  it("stands on legs that the sheets don't reach down to the floor over", () => {
    expect(Math.min(...sheets.map(({ at }) => at.y))).toBeGreaterThan(0.02)
    const onFloor = others.filter(({ at }) => at.y < 0.01)
    expect(onFloor.some(({ pattern }) => /wood/i.test(pattern))).toBe(true)
  })

  it("has folds in the sheets where they hang", () => {
    const low = 0.45
    const steps = 200
    const depths = Array.from({ length: steps }, (_, i) => {
      const x = area.x + (area.width * (i + 0.5)) / steps
      const from = new Vector3(x, low, area.z + area.depth + 1)
      const hit = hitFrom(from, new Vector3(0, 0, -1))
      return hit?.isSheet ? hit.distance : null
    })
    /** Where it is nearer than to both sides of it */
    const folds = depths.filter((here, i) => {
      const [before, after] = [depths[i - 1], depths[i + 1]]
      if (here === null || before == null || after == null) return false
      return here < before && here <= after
    })
    expect(folds.length).toBeGreaterThan(5)
  })

  it("has something that sticks out over all of the sheets, as a lamp does", () => {
    expect(sheets).not.toEqual([])
    const top = Math.max(...sheets.map(({ at }) => at.y))
    expect(Math.max(...others.map(({ at }) => at.y))).toBeGreaterThan(top + 0.2)
  })
})

describe("the next stairs, behind what is stored", () => {
  const back = area.z + 0.4
  const down = new Vector3(0, -1, 0)
  /** How high it is there, from its right end to its left */
  const heights = Array.from({ length: 60 }, (_, i) => {
    const x = area.x + area.width * (1 - (i + 0.5) / 60)
    const hit = hitFrom(new Vector3(x, 3, back), down)
    return hit ? Number((3 - hit.distance).toFixed(2)) : 0
  })

  it("begin at their foot and go up, as those to other floors do", () => {
    const steps = new Set(heights)
    expect(steps.size).toBeGreaterThan(5)
    expect(Math.max(...heights)).toBeGreaterThan(1.2)
    // Up all the way, past the boards at their foot
    const onSteps = heights.slice(10)
    expect(onSteps).toEqual(onSteps.toSorted((a, b) => a - b))
  })

  it("are closed with boards across their foot, as the door of a closed room is", () => {
    const west = new Vector3(-1, 0, 0)
    const [r, g, b] = new Color(FRESH).toArray()
    const boards = Array.from({ length: 40 }, (_, i) => {
      const from = new Vector3(area.x + area.width + 1, 0.03 * i, back)
      return hitFrom(from, west)
    }).filter(
      (hit) =>
        hit &&
        hit.distance < 1.3 &&
        hit.color.r > 0.6 * r &&
        hit.color.g > 0.6 * g &&
        hit.color.b > 0.6 * b,
    )
    expect(boards.length).toBeGreaterThan(8)
  })
})
