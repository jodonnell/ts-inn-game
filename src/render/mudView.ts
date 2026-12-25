import { Mesh, type BufferGeometry } from "three"
import { isGeyserPuddle } from "@/src/sim/erupting"
import { isRoofPuddle } from "@/src/sim/mud"
import type { GameState, Mud } from "@/src/sim/state"
import { isSlush } from "@/src/sim/snowballs"
import { middleOf, roomAt } from "@/src/sim/world"
import { geyserPuddle, mudPatch, roofPuddle, SLUSH } from "./mud"
import { toSpace, type SpacePoint } from "./space"
import type { Stage } from "./stage"

/** All the mud in the inn, the slush, and the puddles of a geyser and under leaks, as far as they are in view. */
export const createMudView = ({ world, config, inn, meshOf }: Stage) => {
  const shapes = {
    mud: mudPatch(config.mudPatch, config.unitsPerTile),
    geyser: geyserPuddle(),
    roof: roofPuddle(config.mudPatch, config.unitsPerTile),
    slush: mudPatch(config.mudPatch, config.unitsPerTile, SLUSH),
  }
  const createPatches = (shape: BufferGeometry, name: string) => {
    /** They are used again and again, for whatever there is. */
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
        const middle: SpacePoint = toSpace(middleOf(patch), 0, config)
        const mesh = patches[index] ?? addPatch()
        mesh.position.set(middle.x, 0, middle.z)
      })
      patches.forEach((mesh, index) => {
        mesh.visible = index < here.length
      })
    }
  }
  const showMud = createPatches(shapes.mud, "mud")
  const showGeyserPuddles = createPatches(shapes.geyser, "puddle")
  const showRoofPuddles = createPatches(shapes.roof, "puddle")
  const showSlush = createPatches(shapes.slush, "slush")
  const show = (state: GameState, maps: readonly string[]) => {
    const here = state.mud.filter((patch) =>
      maps.includes(roomAt(world, middleOf(patch))),
    )
    const isMud = (each: Mud) =>
      !isGeyserPuddle(each) && !isRoofPuddle(each) && !isSlush(each)
    showMud(here.filter(isMud))
    showGeyserPuddles(here.filter(isGeyserPuddle))
    showRoofPuddles(here.filter(isRoofPuddle))
    showSlush(here.filter(isSlush))
  }
  return { shapes: Object.values(shapes), show }
}
