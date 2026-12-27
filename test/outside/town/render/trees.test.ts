import { describe, expect, it } from "vitest"
import { createMason, LAYERS, stemOf } from "@/src/outside/town/render/mason"
import { putThing } from "@/src/outside/town/render/putThing"
import {
  growTree,
  growWood,
  treesOf,
  WITHIN,
} from "@/src/outside/town/render/trees"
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
    frays: tint.getW(i),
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

  it("has what is about its trunk go before its boughs where it opens, but never else", () => {
    // From here on something of a bough is frayed away, though nobody is behind it: see material.ts.
    const EDGE = 0.62
    for (const tree of some.slice(0, 10)) {
      const within = cornersOf(tree).filter(
        ({ isGreen, frays }) => isGreen && Math.abs(frays - WITHIN) < 0.01,
      )
      expect(within.length).toBeGreaterThan(0)
    }
    expect(WITHIN).toBeLessThan(EDGE)
    expect(WITHIN).toBeGreaterThan(EDGE / 2)
  })

  it("has a thin stem up to its tip, for nothing to float where its boughs are opened", () => {
    for (const tree of some.slice(0, 10)) {
      const m = createMason()
      growTree(m, { ...tree, x: 0, z: 0 })
      const { index, attributes } = m.finish()!
      const { position, tint, kind } = attributes
      const corners = Array.from(index!.array)
      const stands = corners.some((_, i) => {
        if (i % 3 !== 0) return false
        const all = corners.slice(i, i + 3)
        const ups = all.map((corner) => position.getY(corner))
        return (
          all.every((c) => kind.getX(c) === LAYERS.indexOf("needles")) &&
          all.every((c) => tint.getW(c) === 0) &&
          Math.max(...ups) > tree.tall - 0.6 &&
          Math.min(...ups) < tree.boughs[0].up + 1
        )
      })
      expect(stands).toBe(true)
    }
  })

  it("keeps its tip on its stem, for neither to be there without the other", () => {
    for (const tree of some.slice(0, 10)) {
      const tip = cornersOf(tree).filter(
        ({ isGreen, up, far }) => isGreen && up > tree.tall - 0.1 && far < 1,
      )
      expect(tip.length).toBeGreaterThan(0)
      for (const { frays } of tip) expect(frays).toBe(0)
    }
  })

  it("has each part of it know where its stem is, for all of it that is as high to go at once", () => {
    for (const tree of some.slice(0, 10)) {
      const m = createMason()
      growTree(m, tree)
      const { position, kind } = m.finish()!.attributes
      let many = 0
      for (let i = 0; i < position.count; i += 1) {
        const stem = stemOf(kind.getZ(i), kind.getW(i))
        const isOfTree = ["needles", "bark"].includes(LAYERS[kind.getX(i)])
        expect(stem !== null).toBe(isOfTree)
        if (!stem) continue
        many += 1
        expect(Math.abs(position.getX(i) - stem[0] - tree.x)).toBeLessThan(0.01)
        expect(Math.abs(position.getZ(i) - stem[1] - tree.z)).toBeLessThan(0.01)
      }
      expect(many).toBeGreaterThan(100)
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
    const bits = [...growWood(slowly, wood, {})].length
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
