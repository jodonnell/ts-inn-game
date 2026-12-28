import { Group } from "three"
import type { WholeState } from "@/src/game/sim/state"
import { areaOf } from "@/src/render/areas"
import type { MoreView, Stage } from "@/src/render/stage"
import { block, cover, join } from "@/src/shared/render/shapes"
import { frontDoorOf } from "@/src/sim/ways"
import { doorstepOf } from "../sim/places"

/*
 * What is seen of the outside by the open front door in the opening: a step of the slabs that
 * lie before it out there, and the dark. The street of the inn isn't drawn, as nobody gets
 * into it: who goes out is in the town at once.
 */

/** As the slabs in ground.ts of the town. */
const SLABS = 0xa79fa6
const JOINT = 0x4a4652
/** How much of the doorway still has the floor of the lobby, in tiles. */
const INSIDE = 0.45
/** How many lie side by side, and what is between them, in tiles. */
const [ACROSS, GAP] = [3, 0.03]

const stepShape = ({ x, z, width, depth }: ReturnType<typeof areaOf>) => {
  const wide = width / ACROSS
  return join([
    block({ x, z, width, depth }, -0.1, 0.115, JOINT, 0),
    ...Array.from({ length: ACROSS }, (_, i) =>
      cover(
        block(
          { x: x + i * wide + GAP / 2, z, width: wide - GAP, depth },
          ...([-0.05, 0.075, SLABS, 0.012] as const),
        ),
        ...(["plaster", 0.1] as const),
      ),
    ),
  ])
}

export const createDoorstep = (stage: Stage): MoreView => {
  const { world, config, meshOf } = stage
  const group = new Group()
  const [door, step] = [frontDoorOf(world), doorstepOf(world)]
  if (!door || !step) return { mesh: group, show() {} }
  const street = door.to.room
  const area = areaOf(step, config)
  // The boards of the lobby go on as far as the foot of the door.
  const depth = area.depth - INSIDE
  group.add(meshOf(stepShape({ ...area, depth }), "doorstep"))
  const isOpening = ({ town }: WholeState) => town?.opening !== undefined
  return {
    mesh: group,
    show(state: WholeState, shown) {
      group.visible = isOpening(state) && shown.includes(street)
    },
    unseen: (state: WholeState, shown) =>
      isOpening(state) && shown.includes(street) ? [street] : [],
  }
}
