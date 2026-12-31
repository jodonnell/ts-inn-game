import { stepCar } from "@/src/game/sim/spotter/car"
import type { Car, SpotterState } from "@/src/game/sim/spotter/state"
import { CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import { TILE } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"
import { beginOut } from "./out"

/* The car alone, with the walker somewhere and nothing else about. */

type Hunt = SpotterState["hunt"]

export const by = (at: Point, x: number, y = 0): Point => ({
  ...{ x: Math.round(at.x + x * TILE), y: Math.round(at.y + y * TILE) },
})

const begun = beginOut()
/** The walker there, with nothing about but what is asked for. */
export const at = (
  where: Point,
  hunt: Partial<Hunt> = {},
  seed = begun.yard.seed,
): SpotterState => {
  const { p1 } = begun.yard.fighters
  const fighters = { p1: { ...p1, ...where } }
  return {
    ...begun,
    refuge: { ...begun.refuge, since: begun.step + 1e6 },
    yard: { ...begun.yard, seed, foes: {}, fighters },
    hunt: {
      ...{ ...begun.hunt, shiftsFrom: 1e6, slowFrom: 1e6, carFrom: 1e6 },
      ...{ traps: [], animals: [], ...hunt },
    },
  }
}

/** A crossing in the middle of the town, and one beside it. */
export const [HERE, NEXT] = [CROSSINGS[5], CROSSINGS[6]]

/** Only the car goes on, for so many steps, which takes next to no time. */
export const driven = (
  first: SpotterState,
  steps: number,
  each: (car: Car | null, state: SpotterState) => void = () => {},
): SpotterState => {
  let state = first
  for (let i = 0; i < steps; i += 1) {
    const step = state.step + 1
    const { yard, car, carFrom } = stepCar(state, state.yard, step)
    state = { ...state, step, yard, hunt: { ...state.hunt, car, carFrom } }
    each(car, state)
  }
  return state
}
