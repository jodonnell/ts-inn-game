import { Group, Mesh, MeshBasicMaterial, type Material } from "three"
import { isLocked } from "@/src/game/sim/spotter/lock"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { TILE } from "@/src/outside/town/sim/place"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { block, join, type Area } from "@/src/shared/render/shapes"

/*
 * The door of the diner while it is locked: two leaves that fill the doorway, a bar across them
 * and a red lamp. Behind it is the open one that the diner is built with.
 */

const [RED, DARK, CHROME, GLASS] = [0xb03a4c, 0x2a1a22, 0xc4ccd8, 0x3a3040]
/** How wide the doorway is and how high, in tiles. */
const [WIDE, HIGH] = [2, 2.1]
const LEAF = WIDE / 2 - 0.04

const leaf = (x: number) => [
  block({ x, z: -0.05, width: LEAF, depth: 0.1 }, 0.04, HIGH - 0.04, RED, 0.02),
  block(
    { x: x + 0.2, z: 0.03, width: LEAF - 0.4, depth: 0.04 },
    ...([1.15, 0.65, GLASS, 0] as const),
  ),
  block(
    { x: x + 0.08, z: 0.03, width: LEAF - 0.16, depth: 0.05 },
    ...([0.12, 0.22, CHROME, 0] as const),
  ),
]

export const createLockedDoor = (material: Material) => {
  const group = new Group()
  const shape = join([
    ...leaf(-WIDE / 2 + 0.02),
    ...leaf(0.02),
    // The bar, what holds it, and the box of the lock in its middle
    block(
      { x: -0.92, z: 0.08, width: 1.84, depth: 0.08 },
      ...([0.82, 0.16, CHROME, 0.02] as const),
    ),
    block(
      { x: -0.24, z: 0.08, width: 0.48, depth: 0.14 },
      ...([0.68, 0.44, DARK, 0.02] as const),
    ),
  ])
  const lampAt: Area = { x: -0.15, z: 0.2, width: 0.3, depth: 0.05 }
  const lampShape = block(lampAt, 0.8, 0.2, 0xffffff, 0)
  const lampLook = new MeshBasicMaterial({ color: 0xff2a1c })
  group.add(
    readyMesh(shape, material, "locked door", { casts: true, receives: true }),
    new Mesh(lampShape, lampLook),
  )
  return {
    group,
    show(state: SpotterState) {
      group.visible = state.refuge.phase === "out" && isLocked(state)
      if (!group.visible) return
      const { x, y, width, height } = mapOf(state.yard.map).home.door
      group.position.set((x + width / 2) / TILE, 0, (y + height) / TILE)
      group.updateMatrixWorld(true)
    },
    dispose() {
      for (const each of [shape, lampShape, lampLook]) each.dispose()
    },
  }
}
