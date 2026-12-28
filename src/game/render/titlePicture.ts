import { Group } from "three"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import type { Postcard } from "@/src/outside/town/render/yardView"
import { SIGN } from "@/src/outside/town/sim/map/lakeside"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { mapOf, playedTownOf } from "@/src/outside/town/sim/theMap"
import type { MoreView, Stage } from "@/src/render/stage"
import { lerp, smooth } from "@/src/shared/render/easing"
import { OPENING } from "../sim/config"
import { isDarkIn } from "../sim/opening"
import type { WholeState } from "../sim/state"
import { revealAt } from "./signReveal"

/*
 * The lights of the inn as they come on in the opening, and then the picture for the name of the
 * game: it is outside, before the inn, and goes from its front door up to the sign at the road.
 * Nobody is out there for that: see opening.ts in sim.
 */

/** How much larger everything is at the door and at the sign than it is for who is out there. */
const ZOOM = { door: 0.85, sign: 2.2 }
/** How much nearer it still gets in each step at the sign. */
const CREEPS = 0.0015
/** So far from the foot of the sign the middle of the picture is, in tiles: it is up at its board. */
const UP = 1.33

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

/** The state as it is drawn from outside: with the empty street. */
export const asSeenOutside = (state: WholeState): WholeState =>
  isSeenOutside(state) ? { ...state, yard: EMPTY } : state

/** What is looked at out there, so far into the step, or null while the inn is seen from inside. */
export const lookAtSign = (
  state: WholeState,
  alpha: number,
  isCalm: boolean,
): Postcard | null => {
  if (!isSeenOutside(state)) return null
  const { lakeside, door } = playedTownOf().plan
  const { cuts, arrives } = OPENING.title
  const since = state.step + alpha - state.town!.opening!.since
  const share = isCalm
    ? 1
    : smooth(Math.min(1, (since - cuts) / (arrives - cuts)))
  const closer = isCalm ? 0 : Math.max(0, since - arrives) * CREEPS
  const from = { x: door.x + door.width / 2, z: door.y - 1 }
  const to = {
    x: lakeside.x + SIGN.x + SIGN.width / 2 - UP,
    z: lakeside.y + SIGN.y + SIGN.depth / 2 - UP,
  }
  return {
    middle: { x: lerp(from.x, to.x, share), z: lerp(from.z, to.z, share) },
    zoom: lerp(ZOOM.door, ZOOM.sign, share) + closer,
    sign: revealAt(since, isCalm),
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
