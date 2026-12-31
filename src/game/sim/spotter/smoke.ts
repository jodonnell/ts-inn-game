import { into } from "@/src/outside/combat/sim/raid/noticing"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import type { Inputs } from "@/src/shared/sim/input"
import { pilotOf } from "./input"
import { HUNT } from "./numbers"
import { walkerOf } from "./seats"
import type { SpotterState, TwistedYard } from "./state"

/*
 * Smoke that the walker throws down at their feet. All who are after them lose them at once, and
 * nobody notices them for as long as they stay in it. The slow one comes on as ever, but the smoke clings to
 * it, wherever it is: so for a good while the walker sees it too.
 */

/** What the walker says to throw one. */
export const THROWS = "smoke"

const isInIt = ({ hunt: { smoke } }: SpotterState, walker: Fighter) =>
  smoke !== null && farBetween(smoke, walker) < HUNT.smoke.wide

/** Nobody is after anybody any more, nor has an idea of where they are. */
const lost = (yard: TwistedYard, now: number): TwistedYard => ({
  ...yard,
  foes: Object.fromEntries(
    Object.entries(yard.foes).map(([id, foe]) => {
      if (!foe.mind) return [id, foe]
      const { sure: _, saw: __, ...mind } = foe.mind
      void [_, __]
      return [
        id,
        { ...foe, does: "walks", since: now, mind: into(mind, "hunts", now) },
      ]
    }),
  ),
})

/** With the smoke that is thrown in this step, if any is, and without what is gone by now. */
export const withSmoke = (
  state: SpotterState,
  inputs: Inputs,
): SpotterState => {
  const { hunt, refuge, yard } = state
  const now = state.step + 1
  if (hunt.smoke)
    return now - hunt.smoke.since < HUNT.smoke.lasts
      ? state
      : { ...state, hunt: { ...hunt, smoke: null } }
  const id = walkerOf(state)
  const walker = yard.fighters[id]
  const { made } = refuge
  if (!made?.smokes || !isUp(walker)) return state
  if (pilotOf(inputs, id).choice !== THROWS) return state
  const { x, y } = walker
  return {
    ...state,
    refuge: { ...refuge, made: { ...made, smokes: made.smokes - 1 } },
    yard: lost(yard, now),
    // Nor is there anything left to follow.
    hunt: {
      ...{ ...hunt, smoke: { x, y, since: now }, scent: [], trails: null },
      slowShownTo: now + HUNT.smoke.shows,
    },
  }
}

/** Whether the walker sees the slow one now, which only the pilot does otherwise. */
export const isSlowShown = ({ hunt, step }: SpotterState): boolean =>
  step < hunt.slowShownTo

/** Whether nobody can notice the walker now. */
export const isHidden = (state: SpotterState): boolean =>
  isInIt(state, state.yard.fighters[walkerOf(state)])

/** The walker as those who hunt have them in this step, */
export const hiding = (yard: TwistedYard, isHidden: boolean): TwistedYard =>
  isHidden
    ? {
        ...yard,
        fighters: Object.fromEntries(
          Object.entries(yard.fighters).map(([id, each]) => [
            ...([id, { ...each, hidden: true as const }] as const),
          ]),
        ),
      }
    : yard
/** and as they are. */
export const unhidden = (yard: TwistedYard): TwistedYard => ({
  ...yard,
  fighters: Object.fromEntries(
    Object.entries(yard.fighters).map(([id, { hidden: _, ...each }]) => {
      void _
      return [id, each]
    }),
  ),
})
