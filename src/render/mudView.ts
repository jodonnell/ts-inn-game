import { Mesh, type BufferGeometry } from "three"
import { isPuddle } from "@/src/sim/mud"
import type { GameState, Mud } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { mudPatch, puddlePatch } from "./mud"
import { toSpace, type SpacePoint } from "./space"
import type { Stage } from "./stage"

/** All the mud and puddles in the inn, as far as they are in view. */
export const createMudView = ({ world, config, inn, meshOf }: Stage) => {
  /** Patches of one shape, which are used again and again, for whatever there is of it. */
  const patchesOf = (
    shape: BufferGeometry,
    name: string,
    isOne: (mud: Mud) => boolean,
  ) => ({ shape, name, isOne, meshes: [] as Mesh[] })
  const kinds = [
    patchesOf(
      ...([mudPatch(config.mudPatch, config.unitsPerTile), "mud"] as const),
      (mud) => !isPuddle(mud),
    ),
    patchesOf(
      ...([
        puddlePatch(config.mudPatch, config.unitsPerTile),
        "puddle",
      ] as const),
      isPuddle,
    ),
  ]
  const show = (state: GameState, maps: readonly string[]) => {
    const all = state.mud.filter((mud) =>
      maps.includes(roomAt(world, middleOf(mud))),
    )
    for (const { shape, name, isOne, meshes } of kinds) {
      const here = all.filter(isOne)
      here.forEach((patch, index) => {
        const middle: SpacePoint = toSpace(middleOf(patch), 0, config)
        let mesh = meshes[index]
        if (!mesh) {
          mesh = meshOf(shape, name)
          mesh.castShadow = false
          meshes.push(mesh)
          inn.add(mesh)
        }
        mesh.position.set(middle.x, 0, middle.z)
      })
      meshes.forEach((mesh, index) => {
        mesh.visible = index < here.length
      })
    }
  }
  return { shapes: kinds.map(({ shape }) => shape), show }
}
