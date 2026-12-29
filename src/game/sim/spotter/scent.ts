import { into } from "@/src/outside/combat/sim/raid/noticing"
import type { Foe } from "@/src/outside/combat/sim/yard/state"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { besideLanes } from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"
import { soundsIn } from "./gadgets"
import { HUNT } from "./numbers"
import { GADGETS, gadgetAt, KINDS } from "./places"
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

/** Whether something else smells more just now. */
const isLured = (state: SpotterState, foe: Foe) =>
  soundsIn(state).some((i) => {
    const { for: senses, heard }: (typeof KINDS)[keyof typeof KINDS] =
      KINDS[GADGETS[i].kind]
    const isSmell = senses.some((each) => each === "smells")
    return isSmell && farBetween(foe, gadgetAt(state.yard.map, i)) <= heard
  })

/** The nose with where it goes by the trail, and when that was left, or null if it is on none. */
export const following = (
  state: SpotterState,
): Readonly<{ yard: TwistedYard; trails: number | null }> => {
  const { yard, hunt, step } = state
  const { nose } = yard.foes
  if (!nose?.mind) return { yard, trails: null }
  const { mind } = nose
  const isAfter =
    mind.mood === "chases" ||
    (mind.mood === "seeks" && mind.there === undefined)
  if (isAfter) return { yard, trails: hunt.trails }
  if (isLured(state, nose)) return { yard, trails: null }
  const reach = hunt.trails === null ? FEEL.whiff : FEEL.follows
  const newest = hunt.scent.findLast(
    (each) =>
      each.at >= (hunt.trails ?? 0) &&
      step - each.at <= FEEL.lasts &&
      farBetween(nose, each) <= reach,
  )
  if (!newest) return { yard, trails: null }
  const isNear =
    farBetween(nose, newest) <= FEEL.bursts && step - newest.at <= FEEL.fresh
  const goal = isNear ? newest : besideLanes(newest, nose)
  const { at: before } = mind
  const isSame = before !== undefined && farBetween(before, goal) < TILE / 2
  // Once it is there it sniffs about.
  if (isSame || farBetween(nose, goal) < THERE)
    return { yard, trails: newest.at }
  const led = { ...nose, mind: into(mind, "hunts", step, goal) }
  return {
    ...{ yard: { ...yard, foes: { ...yard.foes, nose: led } } },
    trails: newest.at,
  }
}
