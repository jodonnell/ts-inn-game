import type { Config } from "./config"
import {
  canGoOnIn,
  isAtTask,
  isGuestIn,
  spotFor,
  type Task,
  type Worker,
} from "./housework"
import { allCarriedBy, carriedBy, putDownTapOf, tapLitter } from "./litter"
import type { Cleaner, GameState } from "./state"
import { walkToGoal } from "./strolling"
import type { Place, World } from "./world"

/*
 * A step of whoever makes up rooms but Sally: on the way to a task, or at it. What there is to
 * do is worked out in housework.ts, and when they work by who has them do it.
 */

/** Where they are, and what they are at. */
export type AtWork = Omit<NonNullable<Cleaner["here"]>, "says">

/** Who works: how fast they walk in a step, and the state with them as they are after it. */
export type Hand<Here extends AtWork> = Readonly<{
  who: Worker
  speed: number
  put: (state: GameState, here: Here) => GameState
}>

export const isAt = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** The state after a step of the way to a place, through any doors, or there. */
export const walkOn = <Here extends AtWork>(
  world: World,
  state: GameState,
  { speed, put }: Hand<Here>,
  here: Here,
  goal: Place,
  config: Config,
): GameState => {
  const pace = { ...config, guestSpeed: speed }
  const walked = walkToGoal(world, state, here, goal, pace)
  const { place, through, doors } = walked
  const { through: _, busy: __, ...rest } = here
  void [_, __]
  const next = { ...rest, place, ...(through && { through }) }
  return { ...put(state, next as unknown as Here), doors }
}

/** The state after a step of a task, or of the way to it. */
export const workOn = <Here extends AtWork>(
  world: World,
  state: GameState,
  hand: Hand<Here>,
  here: Here,
  task: Task,
  config: Config,
): GameState => {
  if (here.through || !isAtTask(world, here.place, task, config)) {
    const spot = spotFor(world, task, config)
    return walkOn(world, state, hand, here, spot, config)
  }
  const { busy, ...idle } = here
  const steps = (busy?.id === task.id ? busy.steps : 0) + 1
  return steps < task.steps
    ? hand.put(state, { ...here, busy: { id: task.id, steps } })
    : hand.put(task.done(state, here.place), idle as unknown as Here)
}

/** Whether they are done with a room that they have begun, or its guest is back in it. */
export const isDoneIn = (
  world: World,
  state: GameState,
  room: string,
  who: Worker,
  config: Config,
): boolean =>
  carriedBy(state, who.id) === undefined
    ? !canGoOnIn(world, state, room, who, config)
    : isGuestIn(world, state, room)

/** The state with what they have in hand on the floor, as there is no place for it. */
export const puttingDown = <Here extends AtWork>(
  world: World,
  state: GameState,
  { who: { id }, put }: Hand<Here>,
  here: Here,
  config: Config,
): GameState => {
  const tap = putDownTapOf(world, state, allCarriedBy(state, id))
  const { place } = here
  return {
    ...put(state, here),
    ...tapLitter(world, state, tap, { id, place }, config),
  }
}
