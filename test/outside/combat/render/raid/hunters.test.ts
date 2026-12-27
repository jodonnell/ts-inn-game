import {
  Box3,
  Mesh,
  MeshLambertMaterial,
  SkinnedMesh,
  Vector3,
  type Object3D,
} from "three"
import { describe, expect, it } from "vitest"
import { createCast } from "@/src/outside/combat/render/yard/cast"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import type { Foe, HunterKind } from "@/src/outside/combat/sim/yard/state"
import { runner } from "../../sim/yard/play"
import { TOY_LOOKS } from "../yard/toyLooks"
import { shadersOf } from "../../../../shared/render/shadersOf"

/* How those who hunt are drawn: what of them has to be seen from above, in the dark. */

const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
const cast = createCast(
  { makeMaterial, material: makeMaterial() },
  ...([TOY_LOOKS, ["ann"], true] as const),
)
const isDrawn = (each: Object3D | null): boolean =>
  !each || (each.visible && isDrawn(each.parent))
const drawn = () => {
  const all: Mesh[] = []
  cast.group.traverse((each) => {
    if (each instanceof Mesh && isDrawn(each)) all.push(each)
  })
  return all
}
const nobody = new Set(drawn())

const hunter = (kind: HunterKind, more: Partial<Foe> = {}): Foe => ({
  ...runner(3200, 3200, { mind: huntingAt({ x: 3200, y: 3200 }, 0) }),
  ...{ kind, way: 1024, since: 0 },
  ...more,
})
/** Has one come there from so many tiles a second away, and says what of them is drawn. */
type Clay = Parameters<typeof cast.showFoe>[8]
const shown = (
  foe: Foe,
  now: number,
  pace = 0,
  clay?: Clay,
): readonly Mesh[] => {
  cast.begin({})
  cast.showFreed(undefined, { x: 0, y: 0, z: 0 }, 0, 0)
  cast.end()
  for (let i = 10; i >= 0; i -= 1) {
    cast.begin({ foe })
    const z = 5 - i * 0.05 * pace
    cast.showFoe("foe", foe, { x: 5, y: 0, z }, now, 0.05, 90, 90, 1, clay)
    cast.end()
  }
  cast.group.updateMatrixWorld(true)
  return drawn().filter((each) => !nobody.has(each))
}
/** What of the world it takes up. */
const boxOf = (foe: Foe, now: number, pace?: number, clay?: Clay) => {
  const box = new Box3()
  const at = new Vector3()
  for (const mesh of shown(foe, now, pace, clay)) {
    if (!(mesh instanceof SkinnedMesh)) continue
    mesh.skeleton.update()
    const { count } = mesh.geometry.getAttribute("position")
    for (let i = 0; i < count; i += 1)
      box.expandByPoint(
        mesh.localToWorld(mesh.getVertexPosition(i, at) as Vector3),
      )
  }
  return box
}
const tall = (box: Box3) => box.max.y - box.min.y

describe("those who hunt", () => {
  it("each have a body of their own, and no luggage", () => {
    for (const kind of ["clay", "glazed"] as const) {
      const all = shown(hunter(kind), 10)
      expect(all).toHaveLength(1)
      expect(all[0].name).toBe(kind === "clay" ? "clay" : "somebody")
    }
  })
})

describe("one of clay", () => {
  const goes = boxOf(hunter("clay"), 10, 7)

  it("is low and long, on hands that are on the ground", () => {
    for (let now = 10; now < 14; now += 1) {
      const box = boxOf(hunter("clay"), now, 7)
      expect(tall(box)).toBeLessThan(1)
      expect(box.max.z - box.min.z).toBeGreaterThan(tall(box))
      expect(Math.abs(box.min.y)).toBeLessThan(0.12)
    }
    expect(tall(goes)).toBeLessThan(tall(boxOf(hunter("glazed"), 10)))
  })

  it("gathers itself before it lunges, and is stretched out as it does", () => {
    const { warns, run } = RAID.hunters.clay
    const long = (box: Box3) => box.max.z - box.min.z
    const gathered = boxOf(hunter("clay", { does: "warns" }), warns - 1)
    const lunges = boxOf(hunter("clay", { does: "runs" }), run.steps / 2, 9)
    expect(long(lunges)).toBeGreaterThan(1.25 * long(gathered))
    expect(lunges.min.y).toBeGreaterThan(goes.min.y)
  })

  it("moves by other numbers, if it is given them", () => {
    const { clay } = RAID.hunters
    const slow = { ...clay, warns: 3 * clay.warns }
    const warns = hunter("clay", { does: "warns" })
    const at = (now: number, numbers?: Clay) => boxOf(warns, now, 0, numbers)
    const usual = at(clay.warns / 3)
    expect(at(clay.warns, slow).max.y).toBeCloseTo(usual.max.y, 1)
  })

  it("lies flat after that, and is up again in the end", () => {
    const { rests } = RAID.hunters.clay
    const rest = (now: number) =>
      tall(boxOf(hunter("clay", { does: "rests" }), now))
    expect(rest(8)).toBeLessThan(0.8 * tall(goes))
    expect(rest(rests)).toBeGreaterThan(rest(8))
  })
})

describe("one of the Glazed", () => {
  it("holds their gun out only as they aim, and shoot", () => {
    const { warns } = RAID.hunters.glazed
    const ahead = (does: Foe["does"], now: number) =>
      boxOf(hunter("glazed", { does }), now).max.z - 5
    const walks = ahead("walks", 5)
    expect(ahead("warns", warns)).toBeGreaterThan(walks + 0.2)
    expect(ahead("rests", 1)).toBeGreaterThan(walks + 0.2)
    // Up it comes, for all to see.
    expect(ahead("warns", 1)).toBeLessThan(ahead("warns", warns))
  })
})

// Last, as all are shown from then on
it("has them need no shader that isn't there from the start", () => {
  cast.showEverything()
  const before = shadersOf(cast.group)
  shown(hunter("clay"), 10)
  shown(hunter("glazed"), 10)
  expect(shadersOf(cast.group)).toEqual(before)
})
