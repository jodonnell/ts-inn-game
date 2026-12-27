import { describe, expect, it } from "vitest"
import { createMason, LAYERS } from "@/src/outside/town/render/mason"
import { putThing } from "@/src/outside/town/render/putThing"
import { growTree, growWood, treesOf } from "@/src/outside/town/render/trees"
import { planOf } from "@/src/outside/town/sim/map/plans"

/* The firs of all woods, as they are grown and drawn. */

const plan = planOf()
const firs = plan.things.filter(({ kind }) => kind === "pine")
const wood = plan.things.find(({ kind }) => kind === "woods")!

/** All corners of what is drawn of a tree, from where it stands. */
const cornersOf = (tree: ReturnType<typeof treesOf>[number]) => {
  const m = createMason()
  growTree(m, { ...tree, x: 0, z: 0 })
  const { position, tint, kind } = m.finish()!.attributes
  return Array.from({ length: position.count }, (_, i) => ({
    ...{ up: position.getY(i), bright: tint.getX(i) + tint.getY(i) },
    far: Math.hypot(position.getX(i), position.getZ(i)),
    isGreen: kind.getX(i) === LAYERS.indexOf("needles"),
  }))
}
const some = firs.slice(0, 40).flatMap(treesOf)

describe("a fir", () => {
  it("has boughs of all lengths around it, for its outline to be uneven", () => {
    for (const { boughs } of some) {
      const low = boughs.slice(0, 6).map(({ long }) => long)
      expect(Math.max(...low) / Math.min(...low)).toBeGreaterThan(1.1)
      // On all sides
      const ways = boughs.map(({ way }) =>
        Math.floor(((way / Math.PI) * 2) % 4),
      )
      expect(new Set(ways).size).toBe(4)
    }
  })

  it("is lighter at the tips of its boughs than in its middle", () => {
    for (const tree of some.slice(0, 10)) {
      const green = cornersOf(tree).filter(
        ({ isGreen, up }) => isGreen && up > 0.5 && up < tree.tall / 2,
      )
      const mean = (all: typeof green) =>
        all.reduce((sum, { bright }) => sum + bright, 0) / all.length
      const widest = Math.max(...green.map(({ far }) => far))
      expect(
        mean(green.filter(({ far }) => far > widest * 0.7)),
      ).toBeGreaterThan(1.5 * mean(green.filter(({ far }) => far < 0.3)))
    }
  })

  it("shows its trunk under its boughs, no wider than its place on the map", () => {
    const { width } = firs[0]
    for (const tree of some) {
      const low = cornersOf(tree).filter(({ up }) => up > 0.03 && up < 0.6)
      expect(low.length).toBeGreaterThan(0)
      for (const { far, isGreen } of low) {
        expect(isGreen).toBe(false)
        expect(far).toBeLessThan(width * 0.75)
      }
    }
  })

  it("keeps no more of the ground from sight than there was", () => {
    for (const tree of some)
      for (const { far, up } of cornersOf(tree)) {
        expect(far).toBeLessThan(1.65)
        expect(up).toBeLessThan(9.6)
      }
  })

  it("is the same each time, and no two are alike", () => {
    expect(treesOf(firs[3])).toEqual(treesOf(firs[3]))
    expect(new Set(some.map(({ tall }) => tall)).size).toBeGreaterThan(30)
  })

  it("has the moon on it where nobody looks, as the thickets have", () => {
    for (const thing of [firs[0], wood]) {
      const m = createMason()
      m.with({ gloss: 0.5 }, () => growTree(m, treesOf(thing)[0]))
      const { kind } = m.finish()!.attributes
      for (let i = 0; i < kind.count; i += 1)
        expect(kind.getY(i) > 0).toBe(
          kind.getX(i) === LAYERS.indexOf("needles"),
        )
    }
  })
})

describe("a wood", () => {
  it("faces the way it is grown", () => {
    for (const map of ["old", undefined] as const)
      for (const { kind, faces } of planOf(map).things)
        if (kind === "woods") expect(faces).toBe("south")
  })

  it("is grown bit by bit, for nothing to stand still meanwhile, and is the same wood", () => {
    const [atOnce, slowly] = [createMason(), createMason()]
    putThing({ m: atOnce, shine: () => {}, sign: () => {} }, wood, [])
    let bits = 0
    for (const _ of growWood(slowly, wood, {})) bits += 1
    expect(bits).toBeGreaterThan(treesOf(wood).length / 8)
    const placesOf = (m: typeof slowly) => {
      const { position } = m.finish()!.attributes
      return [position.count, ...position.array.slice(0, 3000)]
    }
    const [one, other] = [placesOf(atOnce), placesOf(slowly)]
    expect(other[0]).toBe(one[0])
    other.forEach((each, i) => expect(each).toBeCloseTo(one[i], 3))
  })
})
