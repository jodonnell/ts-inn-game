import { Mesh, type BufferGeometry } from "three"
import { isCrumbs } from "@/src/sim/cheese"
import { isYolk } from "@/src/sim/slipping"
import { isGeyserPuddle } from "@/src/sim/erupting"
import { isRoofPuddle, isSpill } from "@/src/sim/mud"
import type { GameState, Mud } from "@/src/sim/state"
import { isSlush } from "@/src/sim/snowballs"
import { middleOf, roomAt } from "@/src/sim/world"
import { yolkShape } from "./henShapes"
import { crumbsShape } from "./kitchen"
import { geyserPuddle, mudPatch, roofPuddle, SLUSH } from "./mud"
import { toStanding } from "./stairs"
import type { Stage } from "./stage"

/**
 * All the mud in the inn, broken eggs, slush, crumbs, and the puddles of a geyser and under leaks, as
 * far as they are in view.
 */
export const createMudView = (stage: Stage) => {
  const { config, inn, meshOf } = stage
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
        const middle = toStanding(
          stage.world,
          { x: x + width / 2, y: y + height / 2 },
          0,
          config,
        )
        const mesh = patches[index] ?? addPatch()
        mesh.position.copy(middle)
      })
      patches.forEach((mesh, index) => {
        mesh.visible = index < here.length
      })
    }
  }
  const shapes = {
    mud: mudPatch(config.mudPatch, config.unitsPerTile),
    yolk: yolkShape(),
    geyser: geyserPuddle(),
    roof: roofPuddle(config.mudPatch, config.unitsPerTile),
    slush: mudPatch(config.mudPatch, config.unitsPerTile, SLUSH),
    crumbs: crumbsShape(),
  }
  const showYolks = createPatches(shapes.yolk, "yolk")
  const showMud = createPatches(shapes.mud, "mud")
  const showGeyserPuddles = createPatches(shapes.geyser, "puddle")
  const showRoofPuddles = createPatches(shapes.roof, "puddle")
  const showSlush = createPatches(shapes.slush, "slush")
  const showCrumbs = createPatches(shapes.crumbs, "crumbs")
  const show = (state: GameState, maps: readonly string[]) => {
    const here = state.mud.filter((patch) =>
      maps.includes(roomAt(stage.world, middleOf(patch))),
    )
    const isMud = (each: Mud) =>
      !isYolk(each) &&
      !isGeyserPuddle(each) &&
      !isRoofPuddle(each) &&
      !isSpill(each) &&
      !isSlush(each) &&
      !isCrumbs(each)
    showMud(here.filter(isMud))
    showYolks(here.filter(isYolk))
    showGeyserPuddles(here.filter(isGeyserPuddle))
    showRoofPuddles(here.filter((each) => isRoofPuddle(each) || isSpill(each)))
    showSlush(here.filter(isSlush))
    showCrumbs(here.filter(isCrumbs))
  }
  return { shapes: Object.values(shapes), show }
}
