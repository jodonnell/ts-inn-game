import { Mesh, type BufferGeometry } from "three"
import { isYolk } from "@/src/sim/slipping"
import type { GameState, Mud } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { yolkShape } from "./henShapes"
import { mudPatch } from "./mud"
import { toSpace, type SpacePoint } from "./space"
import type { Stage } from "./stage"

/** All the mud in the inn, and broken eggs, as far as they are in view. */
export const createMudView = ({ world, config, inn, meshOf }: Stage) => {
  /** Patches of one shape. They are used again and again, for whatever there is. */
  const createPatches = (shape: BufferGeometry, name: string) => {
    const patches: Mesh[] = []
    const addPatch = () => {
      const mesh = meshOf(shape, name)
      mesh.castShadow = false
      patches.push(mesh)
      inn.add(mesh)
      return mesh
    }
    return (here: readonly Mud[]) => {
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
  }
  const mudShape = mudPatch(config.mudPatch, config.unitsPerTile)
  const brokenEgg = yolkShape()
  const showMud = createPatches(mudShape, "mud")
  const showYolks = createPatches(brokenEgg, "yolk")
  const show = (state: GameState, maps: readonly string[]) => {
    const here = state.mud.filter((mud) =>
      maps.includes(roomAt(world, middleOf(mud))),
    )
    showMud(here.filter((patch) => !isYolk(patch)))
    showYolks(here.filter(isYolk))
  }
  return { shapes: [mudShape, brokenEgg], show }
}
