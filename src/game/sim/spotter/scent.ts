import { into } from "@/src/outside/combat/sim/raid/noticing"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { besideLanes } from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"
import { isLured } from "./gadgets"
import { HUNT } from "./numbers"
import type { SpotterState, Trace, TwistedYard } from "./state"

/*
 * What the walker leaves behind them, and how the nose goes by it. It goes to and fro in the
 * woods until it gets a whiff. Then it follows, beside the lanes rather than on them, and comes
 * out only for who is near.
 */

const { scent: FEEL } = HUNT
const TILE = 3200
/** So near is as good as there. */
const THERE = 1.5 * TILE

/** The trail, with where the walker is now. */
export const withScent = (
  scent: readonly Trace[],
  { x, y }: Point,
  now: number,
): readonly Trace[] => {
  if (now % FEEL.every !== 0) return scent
  const left = scent.filter(({ at }) => now - at <= FEEL.lasts)
  // Whoever stands still leaves one trace alone, which stays fresh.
  const last = left.at(-1)
  const before = last && farBetween(last, { x, y }) < TILE / 2 ? -1 : undefined
  return [...left.slice(0, before), { x, y, at: now }]
}

type Follows = Readonly<{
  yard: TwistedYard
  /** When that was left which it goes by, or null if it is on no trail. */
  trails: number | null
  scent: readonly Trace[]
}>

/** The nose with where it goes by the trail. Where that ends for it, what it went by has no more scent. */
export const following = (state: SpotterState): Follows => {
  const { yard, hunt, step } = state
  const { scent } = hunt
  const { nose } = yard.foes
  const none = { yard, trails: null, scent }
  if (!nose?.mind) return none
  const { mind } = nose
  const isAfter =
    mind.mood === "chases" ||
    (mind.mood === "seeks" && mind.there === undefined)
  if (isAfter) return { yard, trails: hunt.trails, scent }
  if (isLured(state, nose)) return none
  const reach = hunt.trails === null ? FEEL.whiff : FEEL.follows
  const newest = scent.findLast(
    (each) =>
      each.at >= (hunt.trails ?? 0) &&
      step - each.at <= FEEL.lasts &&
      farBetween(nose, each) <= reach,
  )
  const { at: before } = mind
  const { trails } = hunt
  // Nothing goes on from there, once it has been there and looked about.
  if (trails !== null && !before && (!newest || newest.at === trails))
    return { ...none, scent: scent.filter(({ at }) => at > trails) }
  if (!newest) return { yard, trails, scent }
  const isNear =
    farBetween(nose, newest) <= FEEL.bursts && step - newest.at <= FEEL.fresh
  const goal = isNear ? newest : besideLanes(newest, nose)
  const isSame = before !== undefined && farBetween(before, goal) < TILE / 2
  // Once it is there it sniffs about.
  if (isSame || farBetween(nose, goal) < THERE)
    return { yard, trails: newest.at, scent }
  const led = { ...nose, mind: into(mind, "hunts", step, goal) }
  return {
    ...{ yard: { ...yard, foes: { ...yard.foes, nose: led } } },
    ...{ trails: newest.at, scent },
  }
}
