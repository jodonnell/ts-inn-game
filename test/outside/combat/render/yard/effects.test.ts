import { InstancedMesh, MeshLambertMaterial } from "three"
import { expect, it } from "vitest"
import { createEffects } from "@/src/outside/combat/render/yard/effects"
import type { FoeKind } from "@/src/outside/combat/sim/yard/state"

/** What flies about once one of these has had enough, by its name. */
const burstOf = (what: FoeKind) => {
  const effects = createEffects(new MeshLambertMaterial(), "ann")
  const at = { x: 3200, y: 3200 }
  effects.happen({ kind: "burst", id: "foe", what, ...at, way: 0 })
  effects.show(0.02, false)
  const all: Record<string, number> = {}
  effects.group.traverse((each) => {
    if (each instanceof InstancedMesh && each.count > 0 && each.visible)
      all[each.name] = each.count
  })
  return all
}

it("has guests burst into what they have on, clay into lumps, and porcelain into shards", () => {
  expect(burstOf("runner").feather).toBeGreaterThan(0)
  const [clay, glazed] = [burstOf("clay"), burstOf("glazed")]
  for (const each of [clay, glazed])
    for (const name of ["feather", "towel", "slipper", "bill"])
      expect(each[name]).toBeUndefined()
  expect(clay.lump).toBeGreaterThan(5)
  expect(clay.limb).toBeGreaterThan(1)
  expect(clay.shard).toBeUndefined()
  expect(glazed.shard).toBeGreaterThan(10)
  // The smile is in one piece.
  expect(glazed.smile).toBe(1)
  expect(glazed.lump).toBeUndefined()
})
