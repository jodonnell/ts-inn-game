import { Group } from "three"
import type { WholeState } from "@/src/game/sim/state"
import { keyLeadsTo } from "@/src/game/sim/wingRooms"
import type { MoreView, Stage } from "@/src/render/stage"

/** Has a line round who a key is for that somebody has, or round the door towards them: see wingRooms.ts. */
export const createKeyGuide = (stage: Stage): MoreView => ({
  // The lines are drawn with all others of their kind.
  mesh: new Group(),
  show() {},
  leads: (state: WholeState, playerId) =>
    keyLeadsTo(stage.world, state, playerId, stage.config),
})
