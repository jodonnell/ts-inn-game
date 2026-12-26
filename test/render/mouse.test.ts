import { afterAll, describe, expect, it } from "vitest"
import { MeshLambertMaterial, Vector3, type BufferGeometry } from "three"
import { createMouse, makeMouseShape } from "@/src/render/mouse"
import { mouseStanding, PAWS, type MouseStance } from "@/src/render/mouseMoves"
import { BODY } from "@/src/shared/render/stance"

const shape = makeMouseShape()
afterAll(() => shape.dispose())
const { count } = shape.getAttribute("position")

type Axis = "x" | "y" | "z"
const cornersOf = (change: Partial<MouseStance> = {}) => {
  const { mesh, hold, dispose } = createMouse(shape, new MeshLambertMaterial())
  hold({ ...mouseStanding(), ...change })
  mesh.updateMatrixWorld(true)
  const corners = Array.from({ length: count }, (_, i) =>
    mesh.getVertexPosition(i, new Vector3()),
  )
  dispose()
  return corners
}
const most = (corners: Vector3[], axis: Axis) =>
  corners.reduce((far, corner) => Math.max(far, corner[axis]), -Infinity)
const least = (corners: Vector3[], axis: Axis) =>
  corners.reduce((far, corner) => Math.min(far, corner[axis]), Infinity)
/** Which corners go elsewhere if that changes. */
const movedBy = (change: Partial<MouseStance>) => {
  const [still, moved] = [cornersOf(), cornersOf(change)]
  return still.flatMap((at, i) => (at.distanceTo(moved[i]) > 1e-6 ? [i] : []))
}
const straight = mouseStanding().tail

describe("a mouse", () => {
  it("stands on the floor, far larger than life but below a person's shoulders", () => {
    const corners = cornersOf()
    expect(least(corners, "y")).toBeCloseTo(0, 2)
    expect(most(corners, "y")).toBeGreaterThan(BODY.hip.y / 2)
    expect(most(corners, "y")).toBeLessThan(BODY.shoulder.y)
  })

  it("is alike on both sides", () => {
    const corners = cornersOf()
    expect(most(corners, "x")).toBeCloseTo(-least(corners, "x"), 2)
  })

  it("is one shape of few triangles", () => {
    expect(count / 3).toBeLessThan(2300)
  })

  it("has a tail as long as the rest of it, which bends to either side", () => {
    const tail = movedBy({ tail: straight.map(() => 1) })
    const corners = cornersOf()
    const own = tail.map((i) => corners[i])
    const rest = corners.filter((_, i) => !tail.includes(i))
    const lengthOf = (some: Vector3[]) => most(some, "z") - least(some, "z")
    expect(lengthOf(own)).toBeGreaterThan(0.7 * lengthOf(rest))
    for (const way of [-1, 1]) {
      const bent = cornersOf({ tail: straight.map(() => way) })
      const tip = tail.reduce((far, i) =>
        corners[i].z < corners[far].z ? i : far,
      )
      expect(way * bent[tip].x).toBeGreaterThan(0.2)
      expect(bent[tip].y).toBeGreaterThan(-0.01)
    }
  })

  it("lays its ears back, so that it is lower", () => {
    const [up, flat] = [0, 1].map((ears) => cornersOf({ ears }))
    expect(most(flat, "y")).toBeLessThan(most(up, "y") - 0.03)
  })

  it("puts each paw where its stance has it", () => {
    const { paws } = mouseStanding()
    for (const paw of PAWS) {
      const lifted = { ...paws, [paw]: { ...paws[paw], up: 0.1 } }
      const own = movedBy({ paws: lifted })
      const [still, moved] = [cornersOf(), cornersOf({ paws: lifted })]
      const sole = own.filter((i) => still[i].y < 0.01)
      expect(sole.length).toBeGreaterThan(0)
      for (const i of sole) expect(moved[i].y - still[i].y).toBeCloseTo(0.1)
    }
  })

  it("is longer and thinner when it stretches", () => {
    const [usual, long] = [1, 1.25].map((stretch) => cornersOf({ stretch }))
    expect(least(long, "z")).toBeLessThan(least(usual, "z"))
  })

  it("frees what is its own, and leaves the shape for other mice", () => {
    const freed: string[] = []
    const material = new MeshLambertMaterial()
    const own: BufferGeometry = shape.clone()
    const { dispose } = createMouse(own, material)
    material.addEventListener("dispose", () => freed.push("material"))
    own.addEventListener("dispose", () => freed.push("shape"))
    dispose()
    expect(freed).toEqual(["material"])
  })
})
