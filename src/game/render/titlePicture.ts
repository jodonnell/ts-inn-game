import { Group } from "three"
import { flatten, type View } from "@/src/shared/render/camera"
import { lerp, smooth } from "@/src/shared/render/easing"
import { toSpace } from "@/src/shared/render/space"
import { middleOf } from "@/src/shared/sim/places"
import { momentOf } from "@/src/shared/sim/state"
import type { LookAway } from "@/src/render/gameView"
import type { MoreView, Stage } from "@/src/render/stage"
import { roomsInView } from "@/src/sim/doors"
import { roomAt, type World } from "@/src/sim/world"
import { OPENING } from "../sim/config"
import { isDarkIn } from "../sim/opening"
import type { WholeState } from "../sim/state"

/*
 * The lights of the inn as they come on in the opening, and how the picture goes out to the
 * sign with its name: see opening.ts in sim, which has all doors on the way open then.
 */

/** How much smaller everything is half way there, and how much larger at the sign. */
const ZOOM = { between: 0.8, there: 2.1 }
/** How high over the ground the middle of the picture is there, in tiles: the name goes below. */
const HEIGHT = 1.05

/** Where the picture looks for the title, so far into the step, or null at any other time. */
export const lookAtSign = (
  world: World,
  state: WholeState,
  alpha: number,
  isCalm: boolean,
  playerId = state.players[0]?.id,
): LookAway | null => {
  const opening = state.town?.opening
  if (opening?.at !== "title" || !world.vacancy) return null
  const from = world.desk
  const own = state.players.find(({ id }) => id === playerId)
  const shown = roomsInView(world, state.doors, roomAt(world, from))
  // It doesn't fly through rooms that aren't there to be seen.
  const isCut = isCalm || !own || !shown.includes(roomAt(world, own.place))
  const gone = momentOf(state) + alpha - opening.since
  const share = isCut
    ? 1
    : smooth(Math.min(1, Math.max(0, gone / OPENING.title.arrives)))
  const there = flatten(toSpace(middleOf(world.vacancy.sign), HEIGHT))
  // Smallest half way, and as it was at first
  const zoom =
    lerp(1, ZOOM.there, share) - 4 * share * (1 - share) * (1 - ZOOM.between)
  return {
    from,
    view: (view: View): View => ({
      ...view,
      pixelsPerTile: view.pixelsPerTile * zoom,
      centre: {
        x: lerp(view.centre.x, there.x, share),
        y: lerp(view.centre.y, there.y, share),
      },
    }),
  }
}

/** Has the lamps off in all rooms whose lights haven't come on yet. */
export const createOpeningLights = (stage: Stage): MoreView => ({
  mesh: new Group(),
  show() {},
  dark: (state: WholeState, shown, isCalm) =>
    state.town?.opening
      ? shown.filter((room) => isDarkIn(stage.world, state, room, isCalm))
      : [],
})
