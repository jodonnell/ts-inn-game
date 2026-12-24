import { Mesh } from "three"
import type { GameState } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { mudPatch } from "./mud"
import { toSpace, type SpacePoint } from "./space"
import type { Stage } from "./stage"

/** All the mud in the inn, as far as it is in view. */
export const createMudView = ({ world, config, inn, meshOf }: Stage) => {
  const mudShape = mudPatch(config.mudPatch, config.unitsPerTile)
  /** They are used again and again, for whatever mud there is. */
  const patches: Mesh[] = []
  const addPatch = () => {
    const mesh = meshOf(mudShape, "mud")
    mesh.castShadow = false
    patches.push(mesh)
    inn.add(mesh)
    return mesh
  }
  const show = (state: GameState, maps: readonly string[]) => {
    const here = state.mud.filter((mud) =>
      maps.includes(roomAt(world, middleOf(mud))),
    )
    here.forEach((patch, index) => {
      const { x, y, width, height } = patch
      const middle: SpacePoint = toSpace(
        { x: x + width / 2, y: y + height / 2 },
        0,
        config,
      )
      const mesh = patches[index] ?? addPatch()
      mesh.position.set(middle.x, 0, middle.z)
    })
    patches.forEach((mesh, index) => {
      mesh.visible = index < here.length
    })
  }
  return { shape: mudShape, show }
}
