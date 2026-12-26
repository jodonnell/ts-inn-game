import type { Config } from "./config"
import { foamSpotsOf, SOAPY_WASHER, spotsBeside, type FoamSpot } from "./foam"
import { type Work, workAfter } from "./jobs"
import { randomBelow } from "@/src/shared/sim/random"
import type { Foam, GameState } from "./state"
import type { World } from "./world"

/*
 * How foam spreads. While the washer runs, there is more of it all the time, always as
 * near to the washer as there is room: what is mopped up there is soon back. Once it is
 * stopped, what is left still spreads for a while, but slower and at any of its ends. In
 * the end it goes by itself, from its far ends on, so that it never needs anybody.
 */

/** Where the next patch comes, if there is a place for one. */
const nextSpot = (
  world: World,
  { step, foam }: Readonly<{ step: number; foam: Foam }>,
  config: Config,
): FoamSpot | undefined => {
  const isThere = (id: string) => Object.hasOwn(foam.spots, id)
  if (Object.keys(foam.spots).length >= config.foam.most) return undefined
  const isRunning = foam.stopped === undefined
  const free = foamSpotsOf(world).filter(
    ({ id, far }) =>
      !isThere(id) &&
      ((isRunning && far === 0) || spotsBeside(world, id).some(isThere)),
  )
  // They are in order from the washer on.
  if (isRunning || free.length === 0) return free[0]
  // As good as by chance
  return free[randomBelow(step, free.length).value]
}

/** The foam after a step, given what was worked on in it. */
export const stepFoam = (
  world: World,
  { step, foam }: Pick<GameState, "step" | "foam">,
  worked: readonly Work[],
  config: Config,
): GameState["foam"] => {
  if (!foam) return foam
  const { grows, stopSteps, mopSteps, lasts, thinsAfter, thins } = config.foam
  const { since, work: before = 0 } = foam
  const work = workAfter(worked, SOAPY_WASHER, before)
  const isStopped = work >= stopSteps || step - since >= lasts
  const stopped = foam.stopped ?? (isStopped ? step : undefined)
  const left = Object.entries(foam.spots)
    .map(([id, done]) => [id, workAfter(worked, id, done)] as const)
    .filter(([, done]) => done < mopSteps)
  const now: Foam = {
    ...{ since, spots: Object.fromEntries(left) },
    ...(stopped === undefined ? work > 0 && { work } : { stopped }),
  }
  if (stopped !== undefined && left.length === 0) return null
  const spread = step - (stopped ?? since)
  if (stopped !== undefined && spread >= thinsAfter) {
    if ((spread - thinsAfter) % thins !== 0) return now
    const last = foamSpotsOf(world).findLast(({ id }) =>
      Object.hasOwn(now.spots, id),
    )
    const spots = Object.fromEntries(left.filter(([id]) => id !== last?.id))
    return Object.keys(spots).length === 0 ? null : { ...now, spots }
  }
  const every = stopped === undefined ? grows.running : grows.stopped
  if (spread === 0 || spread % every !== 0) return now
  const next = nextSpot(world, { step, foam: now }, config)
  return next ? { ...now, spots: { ...now.spots, [next.id]: 0 } } : now
}
