import { describe, expect, it } from "vitest"
import { isLit } from "@/src/game/sim/spotter/car"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { Car, SpotterState } from "@/src/game/sim/spotter/state"
import { isBefore } from "@/src/outside/combat/sim/raid/sight"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import {
  farBetween,
  TURN,
  turned,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { TILE } from "@/src/outside/town/sim/place"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import type { Point } from "@/src/shared/sim/places"
import { at, by, driven, HERE, NEXT } from "./driving"

/* The car looks for the walker by its headlights. */

const { sees } = HUNT.car
/** On its way along a lane, with a straight bit of it ahead */
const from = by(HERE, 6)
const { step } = at(HERE)
const car: Car = { ...from, way: 0, from: HERE, to: NEXT, came: step }
const ahead = by(from, 9)
const before = (where: Point, more: Partial<SpotterState["hunt"]> = {}) =>
  at(where, { car, ...more })
const isStopped = ({ hunt }: SpotterState) => hunt.car?.stops !== undefined
/** When it has noticed them, in steps from now, or null if it goes by. */
const noticedAfter = (state: SpotterState, steps = 200): number | null => {
  let after: number | null = null
  driven(state, steps, (_, now) => {
    if (isStopped(now)) after ??= now.step - step
  })
  return after
}

it("notices who is in its light, and not at once but within a moment", () => {
  for (const far of [5, 8, 11]) {
    const after = noticedAfter(before(by(from, far)))
    expect(after).toBeGreaterThan(0.25 * STEPS_PER_SECOND)
    expect(after).toBeLessThan(1.5 * STEPS_PER_SECOND)
  }
})

it("doesn't notice who jumps aside as the light gets to them", () => {
  const speed = (YARD.fighter.speed * RAID.paces.runs) / 100
  let state = before(by(from, sees.far / TILE + 1))
  for (let i = 0; i < 150; i += 1) {
    const { p1 } = state.yard.fighters
    const isGone = p1.y > from.y + 5 * TILE
    const y = isLit(state, p1) || p1.y > from.y ? p1.y + speed : p1.y
    const fighters = { p1: { ...p1, y: isGone ? p1.y : y } }
    state = driven({ ...state, yard: { ...state.yard, fighters } }, 1)
    expect(isStopped(state)).toBe(false)
  }
  expect(state.yard.fighters.p1.y).toBeGreaterThan(from.y)
})

describe("goes by who", () => {
  it("is beside the lane in the dark", () => {
    expect(noticedAfter(before(by(ahead, 0, 7)))).toBeNull()
  })

  it("has something between them and its light", () => {
    // All about before it, wherever it is along two lanes
    const hidden = Array.from({ length: 36 }, (_, i) =>
      by(HERE, ...((i % 2 ? [3 + i, 0] : [0, 3 + i]) as [number, number])),
    ).flatMap((place, i): SpotterState[] => {
      const way = i % 2 ? 0 : TURN / 4
      const here: Car = { ...car, ...place, way }
      return Array.from({ length: 24 * 16 }, (_, i) => {
        const [far, off] = [(i % 24) / 2, Math.floor(i / 24) / 2 - 4]
        return way === 0 ? by(place, far, off) : by(place, off, far)
      })
        .filter((each) => isBefore({ ...place, aim: way }, sees, each))
        .map((each) => at(each, { car: here }))
        .filter((state) => !isLit(state, state.yard.fighters.p1))
    })
    expect(hidden.length).toBeGreaterThan(0)
    for (const state of hidden) {
      // It goes on a little in a step.
      const { car: next } = driven(state, 1).hunt
      const isSeen = isLit(
        { ...state, hunt: { ...state.hunt, car: next } },
        state.yard.fighters.p1,
      )
      expect(next!.sure !== undefined).toBe(isSeen)
    }
  })

  it("is in smoke", () => {
    const smoke = { ...ahead, since: step }
    expect(noticedAfter(before(ahead, { smoke }), 40)).toBeNull()
  })

  it("lies there already", () => {
    const state = before(ahead)
    const { p1 } = state.yard.fighters
    const down = { since: step, helped: 0 }
    const fighters = { p1: { ...p1, hearts: 0, down } }
    expect(
      noticedAfter({ ...state, yard: { ...state.yard, fighters } }),
    ).toBeNull()
  })
})

it("brakes, stands there before them, and keeps its lights on them", () => {
  const first = before(ahead)
  const after = driven(first, noticedAfter(first)! + 1)
  const then = driven(after, HUNT.car.stops.brakes)
  const { p1 } = then.yard.fighters
  expect(isStopped(then)).toBe(true)
  expect(then.yard.fighters).toEqual(first.yard.fighters)
  expect(farBetween(then.hunt.car!, after.hunt.car!)).toBeLessThan(3 * TILE)
  expect(driven(then, 3).hunt.car).toMatchObject({
    ...{ x: then.hunt.car!.x, y: then.hunt.car!.y },
  })
  // They go aside, and the light follows them.
  let state = then
  for (let i = 1; i <= 5; i += 1) {
    const aside = { p1: { ...p1, ...by(p1, 0, i * 0.15) } }
    state = driven({ ...state, yard: { ...state.yard, fighters: aside } }, 1)
  }
  const { stops, ...stands } = state.hunt.car!
  const off = turned(stops!.aim, wayTo(stands, state.yard.fighters.p1))
  expect(off).toBe(0)
  expect(stops!.aim).not.toBe(stands.way)
})
