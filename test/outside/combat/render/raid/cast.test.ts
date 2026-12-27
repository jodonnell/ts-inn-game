import { Mesh, MeshLambertMaterial, Vector3, type Object3D } from "three"
import { describe, expect, it } from "vitest"
import { createCast } from "@/src/outside/combat/render/yard/cast"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { NO_KIT } from "../../sim/raid/having"
import { quietYard, runner } from "../../sim/yard/play"
import { TOY_LOOKS } from "../yard/toyLooks"
import { shadersOf } from "../../../../shared/render/shadersOf"

const isDrawn = (each: Object3D | null): boolean =>
  !each || (each.visible && isDrawn(each.parent))

it("has a body for whoever comes into sight, however many there are in a town", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const foe = runner(3200, 3200)
  const ids = Array.from({ length: 90 }, (_, i) => `foe-${i}`)
  const all = Object.fromEntries(ids.map((id) => [id, foe]))
  for (const id of ids) {
    cast.begin(all)
    for (const other of ids) if (other !== id) cast.hide(other)
    cast.showFoe(id, foe, { x: 1, y: 0, z: 1 }, 1, 0.016, 10, 10, 1)
    cast.end()
    let many = 0
    cast.group.traverse((each) => {
      if (each instanceof Mesh && each.name === "somebody" && isDrawn(each))
        many += 1
    })
    expect(many).toBe(1)
  }
})

it("draws who fades out in part, with no other shader, and then not at all", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const foe = runner(3200, 3200)
  const at = { x: 1, y: 0, z: 1 }
  const bodies = () => {
    let many = 0
    cast.group.traverse((each) => {
      if (each instanceof Mesh && each.name === "somebody" && isDrawn(each))
        many += 1
    })
    return many
  }
  const before = bodies()
  const show = (shown: number) => {
    cast.begin({ one: foe })
    if (shown > 0) cast.showFoe("one", foe, at, 1, 0.016, 10, 10, shown)
    else cast.hide("one")
    cast.end()
  }
  show(1)
  expect(bodies()).toBe(before + 1)
  const shaders = shadersOf(cast.group)
  show(0.5)
  expect(bodies()).toBe(before + 1)
  expect(shadersOf(cast.group)).toEqual(shaders)
  show(0)
  expect(bodies()).toBe(before)
})

describe("what is in somebody's hands", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const { ann } = quietYard().fighters
  const HELD = ["pistol", "scythe", "shotgun", "nailer"] as const
  const NOW = 100
  /** What of that is to be seen, as she aims east and has swung it so long ago. */
  const seen = (hand: (typeof HELD)[number], ago?: number) => {
    const found = { kit: NO_KIT, ...(hand !== "pistol" && { hand }) }
    const swings = ago === undefined ? {} : { swings: NOW - ago }
    const fighter = { ...ann, found, ...swings }
    for (let i = 0; i < 40; i += 1)
      cast.showFighter("ann", fighter, { x: 0, y: 0, z: 0 }, 0, NOW, 0.05)
    cast.group.updateMatrixWorld(true)
    const all: Mesh[] = []
    cast.group.traverse((each) => {
      if (HELD.some((what) => what === each.name) && isDrawn(each))
        all.push(each as Mesh)
    })
    return all
  }
  /** Where its end is that is furthest from the hand: the point of a blade. */
  const tipOf = (mesh: Mesh) => {
    const places = mesh.geometry.getAttribute("position")
    const [tip, each] = [new Vector3(), new Vector3()]
    for (let i = 0; i < places.count; i += 1)
      if (each.fromBufferAttribute(places, i).length() > tip.length())
        tip.copy(each)
    return mesh.localToWorld(tip)
  }

  it("is just what they hold", () => {
    for (const hand of HELD)
      expect(seen(hand).map(({ name }) => name)).toEqual([hand])
  })

  it("sweeps from one side to the other, if it is a scythe", () => {
    const { lasts, every } = RAID.arms.scythe
    const at = (ago?: number) => tipOf(seen("scythe", ago)[0])
    const held = at()
    const all = Array.from({ length: every }, (_, ago) => at(ago))
    // South is to her right, as she looks east.
    expect(all[0].z).toBeGreaterThan(0.3)
    expect(Math.min(...all.map(({ z }) => z))).toBeLessThan(-0.3)
    // It is before her while it still gets somebody, and about as far as it reaches.
    const out = Math.max(...all.slice(0, lasts + 1).map(({ x }) => x))
    expect(out).toBeGreaterThan(held.x + 0.2)
    expect(out).toBeGreaterThan((0.8 * RAID.arms.scythe.reach) / 3200)
    // By the next one it is back where it was.
    expect(at(every).distanceTo(held)).toBeLessThan(0.1)
  })
})

it("draws nobody who isn't there, once all has been shown to the graphics card", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const bodies = () => {
    let many = 0
    cast.group.traverse((each) => {
      if (each instanceof Mesh && each.name === "somebody" && isDrawn(each))
        many += 1
    })
    return many
  }
  cast.showEverything()
  expect(bodies()).toBeGreaterThan(9)
  cast.begin({})
  cast.showFreed(undefined, { x: 0, y: 0, z: 0 }, 0, 0)
  cast.end()
  // Only the player
  expect(bodies()).toBe(1)
})
