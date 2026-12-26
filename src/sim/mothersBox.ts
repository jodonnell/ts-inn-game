import { saidAside } from "./aside"
import { BOX } from "./boxOnDesk"
import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import type { MotherWordId } from "./dialogue"
import { isHeldBy, without } from "./loose"
import { isInReach } from "./reach"
import { withChanged } from "./shared"
import { lineSteps } from "./speech"
import { bodyOf } from "./standing"
import type { GameState, MothersBox, Player } from "./state"
import { stepsInside, strangerAt, type Stranger } from "./stranger"
import { roomAt, type World } from "./world"

/*
 * The box that somebody leaves on the front desk as they check out in a hurry, on some later
 * days: see laterEvents.ts. They ring about it: it is their mother. They come by for her, and
 * until then she is to be kept off the floor and indoors. On the desk she stands well, until
 * somebody who waits there shoves her off it.
 *
 * Whose mother it is is no guest any more: see stranger.ts. What changes from step to step is
 * in stepBox.ts, and where the box can be in boxOnDesk.ts.
 */

/** Whose mother it is, for who talks to them. No guest has this id. */
export const CHILD = "mothers-child"

/** What a tap beside them does: hand her over, or ask them to wait without her. */
export type ChildTap =
  Readonly<{ kind: "giveBox" }> | Readonly<{ kind: "holdOnForBox" }>

/** They finish what they say before they go. */
const leavesAt = ({ left, says }: MothersBox, config: Config) =>
  left !== undefined && says ? says.since + lineSteps(says.line, config) : left

/** Where they are and what they do, or null while they aren't on their way. */
export const childAt = (
  world: World,
  { mother, step }: Pick<GameState, "mother" | "step">,
  config: Config,
): Stranger | null => {
  if (mother?.told === undefined) return null
  const comes = mother.told + stepsIn(config.mother.comesAfter, config)
  const leaves = leavesAt(mother, config)
  return strangerAt(world, { comes, leaves }, step, config)
}

/** Whether they have waited for long enough by now. */
export const isChildFedUp = (
  world: World,
  { mother, step }: Pick<GameState, "mother" | "step">,
  config: Config,
): boolean => {
  if (mother?.told === undefined || mother.left !== undefined) return false
  const { comesAfter, waits, waitsLonger } = config.mother
  const minutes = comesAfter + waits + (mother.asked ? waitsLonger : 0)
  const walks = stepsInside(world, config)
  return step >= mother.told + stepsIn(minutes, config) + walks
}

/** What a tap beside them does, while they wait. */
export const childTapOf = (
  world: World,
  state: Pick<GameState, "mother" | "step" | "keepsakes">,
  { id, place }: Player,
  config: Config,
): ChildTap | null => {
  const { mother, keepsakes } = state
  const child = childAt(world, state, config)
  if (!mother || mother.left !== undefined || child?.does !== "waits")
    return null
  if (roomAt(world, child.place) !== roomAt(world, place)) return null
  if (!isInReach(place, bodyOf(child, config), config)) return null
  if (Object.hasOwn(keepsakes, BOX) && isHeldBy(keepsakes[BOX], id))
    return { kind: "giveBox" }
  return mother.asked ? null : { kind: "holdOnForBox" }
}

/** Whether she has lain about for too long. */
const isCold = ({ cold = 0 }: MothersBox, { mother }: Config) =>
  cold >= mother.mindsAfter

/**
 * The state after such a tap, from this step on. It changes nothing if someone settled
 * before them has left it nothing to do.
 */
export const meetChild = <
  T extends Pick<GameState, "mother" | "keepsakes" | "rewards" | "players">,
>(
  state: T,
  tap: ChildTap,
  by: string,
  since: number,
  config: Config,
): T => {
  const { mother, keepsakes, rewards = [], players } = state
  if (!mother || mother.left !== undefined) return state
  // Once that has been said
  const answers = since + config.replySteps
  const saying = (choice: MotherWordId) =>
    withChanged(players, by, (player) => saidAside(player, choice, since))
  if (tap.kind === "holdOnForBox") {
    if (mother.asked) return state
    const says = { line: "waitsForBox", since: answers } as const
    return {
      ...{ ...state, mother: { ...mother, asked: true, says } },
      players: saying("motherIsComing"),
    }
  }
  if (!Object.hasOwn(keepsakes, BOX) || !isHeldBy(keepsakes[BOX], by))
    return state
  const cold = isCold(mother, config)
  const line = cold ? "getsBoxCold" : "getsBox"
  const amount = cold ? config.mother.tipIfCold : config.mother.tip
  return {
    ...state,
    keepsakes: without(keepsakes, BOX),
    mother: { ...mother, left: since, says: { line, since: answers } },
    rewards: [...rewards, { amount, paidAt: since }],
    players: saying("hereIsMother"),
  }
}

/** The state in which the next guest who checks out is to leave it, or soon somebody else. */
export const leaveBox = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const waits = Math.floor(timeOf(state, config)) + config.mother.leftWithin
  return state.mother ? state : { ...state, mother: { waits } }
}
