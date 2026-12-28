import { Group } from "three"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import type { Postcard } from "@/src/outside/town/render/yardView"
import { SIGN } from "@/src/outside/town/sim/map/lakeside"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { mapOf, playedTownOf } from "@/src/outside/town/sim/theMap"
import type { MoreView, Stage } from "@/src/render/stage"
import { lerp, smooth } from "@/src/shared/render/easing"
import { OPENING } from "../sim/config"
import { isDarkIn, isSignOut } from "../sim/opening"
import type { WholeState } from "../sim/state"

/*
 * The lights of the inn as they come on in the opening, and then the picture for the name of the
 * game: it is outside, before the inn, and goes from its front door up to the sign at the road.
 * Nobody is out there for that: see opening.ts in sim.
 */

/** How much larger everything is at the door and at the sign than it is for who is out there. */
const ZOOM = { door: 0.85, sign: 1.7 }
/** So far from the foot of the sign the middle of the picture is, in tiles: it is up at its board. */
const UP = 0.6

/** Whether the inn is seen from outside, though nobody is there. */
export const isSeenOutside = ({ step, town }: WholeState): boolean =>
  town?.opening?.at === "title" &&
  step - town.opening.since >= OPENING.title.cuts

/** A street with nobody in it. */
const EMPTY: Yard = {
  ...beginStreet(mapOf(), {
    ...{ step: 0, seed: 1, players: [], owns: [], places: 0 },
    ...{ isBakerHome: true, isFirst: true },
  }).yard,
  foes: {},
}

/** The state as it is drawn from outside: with the empty street, and the sign as it lights up. */
export const asSeenOutside = (
  { noVacancy: _, ...state }: WholeState,
  isCalm: boolean,
): WholeState => {
  void _
  const steps = state.step - (state.town?.opening?.since ?? 0)
  return {
    ...state,
    ...(isSeenOutside(state) && { yard: EMPTY }),
    ...(isSignOut(steps, isCalm) && { noVacancy: true }),
  }
}

/** What is looked at out there, so far into the step, or null while the inn is seen from inside. */
export const lookAtSign = (
  state: WholeState,
  alpha: number,
  isCalm: boolean,
): Postcard | null => {
  if (!isSeenOutside(state)) return null
  const { lakeside, door } = playedTownOf().plan
  const { cuts, arrives } = OPENING.title
  const gone = state.step + alpha - state.town!.opening!.since - cuts
  const share = isCalm ? 1 : smooth(Math.min(1, gone / (arrives - cuts)))
  const from = { x: door.x + door.width / 2, z: door.y - 1 }
  const to = {
    x: lakeside.x + SIGN.x + SIGN.width / 2 - UP,
    z: lakeside.y + SIGN.y + SIGN.depth / 2 - UP,
  }
  return {
    middle: { x: lerp(from.x, to.x, share), z: lerp(from.z, to.z, share) },
    zoom: lerp(ZOOM.door, ZOOM.sign, share),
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
