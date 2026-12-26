import { Group, type Material } from "three"
import type { Config } from "@/src/sim/config"
import { matsIn, nappersAt } from "@/src/sim/naps"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import { block, join } from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Here } from "./stage"

/*
 * The mats of those who nap in the lobby: see naps.ts in src/sim. Each is there for as long
 * as somebody lies on it. The people are drawn with the crowd, like guests.
 */

/** How high a mat is, in tiles. */
export const MAT_HEIGHT = 0.06

const COLORS = [0x5f8f8a, 0xc98f4e, 0x8a5f7f]

/** A mat with its middle here, and a pillow at its north end. */
const makeMat = (color: number) =>
  join([
    block(
      { x: -0.36, z: -0.68, width: 0.72, depth: 1.36 },
      ...([0, MAT_HEIGHT, color, 0.02] as const),
    ),
    block(
      { x: -0.25, z: -0.64, width: 0.5, depth: 0.3 },
      ...([MAT_HEIGHT, 0.07, 0xf1e8d6, 0.03] as const),
    ),
  ])

export const createMats = (here: Here, config: Config, material: Material) => {
  const group = new Group()
  const shapes = COLORS.map(makeMat)
  const mats = matsIn(here.world, config).map((place, who) => {
    const shape = shapes[who % shapes.length]
    const mesh = readyMesh(shape, material, `napper-${who}: mat`, SHADED)
    const { x, z } = toSpace(place, 0, config)
    mesh.position.set(x, 0, z)
    mesh.visible = false
    group.add(mesh)
    return mesh
  })
  const lobby = roomAt(here.world, here.world.desk)
  return {
    group,
    show(state: GameState, shown: readonly string[]) {
      for (const mat of mats) mat.visible = false
      if (!state.nap || !shown.includes(lobby)) return
      for (const { who, isLying } of nappersAt(here.world, state, config))
        mats[who].visible = isLying
    },
    /** Their shapes are freed with all others of the scene. */
    dispose: () => material.dispose(),
  }
}
