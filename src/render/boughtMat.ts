import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { areaOf } from "./areas"
import { RUG_HEIGHT, rugShapes } from "./rugs"
import { join, type Area } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"

/*
 * The doormat from the shop, on the rug inside the front door. It is made at the start,
 * and shown once the inn has it.
 */

const SIZE = { width: 1.3, depth: 0.6 }
/** How far it is from the door. */
const CLEAR = 0.2
/** How far it is raised, for its ribs to be over the rug it is on, and still under any mud. */
const RAISED = RUG_HEIGHT - 0.0115

export const createBoughtMatView = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
) => {
  if (map !== roomAt(world, world.desk)) return undefined
  const { frontDoor } = world.rooms[map]
  if (!frontDoor) return undefined
  const door = areaOf(frontDoor, config)
  const area: Area = {
    ...SIZE,
    x: door.x + (door.width - SIZE.width) / 2,
    z: door.z + CLEAR,
  }
  const mat = meshOf(
    join(rugShapes("doormat", area)).translate(0, RAISED, 0),
    "doormat from the shop",
    materialOf(map),
  )
  mat.castShadow = false
  roomOf(map).group.add(mat)
  return ({ innOwns }: Pick<GameState, "innOwns">) => {
    mat.visible = innOwns.includes("doormat")
  }
}
