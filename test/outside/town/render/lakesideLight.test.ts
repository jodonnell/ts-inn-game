import { expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import { createMason } from "@/src/outside/town/render/mason"
import {
  createPools,
  moonOnTrees,
} from "@/src/outside/town/render/lakesideLight"
import {
  FRONT_DOOR,
  LAKESIDE_THINGS,
} from "@/src/outside/town/sim/map/lakeside"
import type { TownThing } from "@/src/outside/town/sim/map/kinds"

it("lies warm on the asphalt under every lamp of the lot, and before the front door", () => {
  const pools = createPools({ x: 0, y: 0 })
  const { position, color } = pools.mesh.geometry.attributes
  const isLitAt = (x: number, z: number) =>
    Array.from({ length: position.count }, (_, i) => i).some(
      (i) =>
        Math.hypot(position.getX(i) - x, position.getZ(i) - z) < 0.6 &&
        color.getX(i) > 0.1 &&
        color.getX(i) > 1.5 * color.getZ(i),
    )
  const lamps = LAKESIDE_THINGS.filter(({ kind }) => kind === "lotLamp")
  expect(lamps.length).toBeGreaterThan(3)
  for (const { x, y, width, depth } of lamps)
    expect(isLitAt(x + width / 2, y + depth / 2)).toBe(true)
  expect(isLitAt(FRONT_DOOR.x + FRONT_DOOR.width / 2, FRONT_DOOR.y)).toBe(true)
  pools.dispose()
})

it("is the moon's on every tree of the woods", () => {
  const isTree = ({ kind }: TownThing) => kind === "pine" || kind === "woods"
  for (const tree of LAKESIDE_THINGS.filter(isTree)) {
    const m = createMason()
    moonOnTrees({ m } as Tools, [tree])
    const shape = m.finish()
    expect(shape, `${tree.kind} at ${tree.x} ${tree.y}`).not.toBeNull()
    shape!.computeBoundingBox()
    expect(shape!.boundingBox!.max.y).toBeGreaterThan(2)
  }
})
