import { Group } from "three"
import type { WholeState } from "@/src/game/sim/state"
import { FURNITURE } from "@/src/render/furniture"
import { signSwitchIn } from "@/src/render/neonSign"
import type { MoreView, Stage } from "@/src/render/stage"
import { join } from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import { doorTowards } from "@/src/sim/doors"
import { roomAt } from "@/src/sim/world"
import { aimOf, thingsIn, THINGS } from "../sim/openingActs"
import { pieceIn } from "./generator"
import { THING_SHAPES } from "./openingThings"

/*
 * What players are to do next in the opening has a line round it, and until they are in the
 * room of that, the door towards it: what lies by the generator, the way out, the generator
 * once they have fuel, and the switch of the sign.
 */

export const createOpeningGuide = (stage: Stage): MoreView => {
  const { world, config, markOf } = stage
  const things = THINGS.map((what) => ({
    what,
    mark: markOf(THING_SHAPES[what](), what),
  }))
  const machine = pieceIn(stage, "generator")
  const generator =
    machine && markOf(join(FURNITURE.generator(machine.area)), "generator")
  const button = signSwitchIn(stage)
  const sign = button && markOf(button.shape, "sign switch")
  return {
    // The lines are drawn with all others of their kind.
    mesh: new Group(),
    show(state: WholeState, shown, { playerId }) {
      const opening = state.town?.opening
      const own = state.players.find(({ id }) => id === playerId)
      const aim = opening && own ? aimOf(world, opening) : null
      const isThere = aim && own && roomAt(world, own.place) === aim.room
      const is = isThere && shown.includes(aim.room) ? aim.is : null
      const lie = is === "things" ? thingsIn(world, state) : []
      for (const { what, mark } of things) {
        const at = lie.find((each) => each.what === what)?.place
        mark.visible = at !== undefined
        if (at) mark.position.copy(toSpace(at, 0, config))
      }
      if (generator) generator.visible = is === "generator"
      if (sign) sign.visible = is === "sign"
    },
    leads(state: WholeState, playerId) {
      const opening = state.town?.opening
      if (!opening) return undefined
      const own = state.players.find(({ id }) => id === playerId)
      const aim = own && aimOf(world, opening)
      const here = own && roomAt(world, own.place)
      const isElsewhere = aim && here !== undefined && here !== aim.room
      return {
        goals: [],
        door: isElsewhere ? doorTowards(world, here, [aim.room]) : null,
      }
    },
  }
}
