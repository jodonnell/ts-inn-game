import { Mesh, type BufferGeometry } from "three"
import type { GameState, Mud } from "@/src/sim/state"
import { isSlush } from "@/src/sim/snowballs"
import { middleOf, roomAt } from "@/src/sim/world"
import { mudPatch, SLUSH } from "./mud"
import { toSpace, type SpacePoint } from "./space"
import type { Stage } from "./stage"

/** All the mud in the inn, and the slush, as far as it is in view. */
export const createMudView = ({ world, config, inn, meshOf }: Stage) => {
  const { unitsPerTile } = config
  /** Patches of one kind, which are used again and again, for whatever there is of it. */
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
  const mud = mudPatch(config.mudPatch, unitsPerTile)
  const slush = mudPatch(config.mudPatch, unitsPerTile, SLUSH)
  const showMud = createPatches(mud, "mud")
  const showSlush = createPatches(slush, "slush")
  const show = (state: GameState, maps: readonly string[]) => {
    const here = state.mud.filter((patch) =>
      maps.includes(roomAt(world, middleOf(patch))),
    )
    showMud(here.filter((patch) => !isSlush(patch)))
    showSlush(here.filter(isSlush))
  }
  return { shapes: [mud, slush], show }
}
