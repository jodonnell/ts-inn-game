import { describe, expect, it } from "vitest"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { Car, SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { hunterOf } from "@/src/outside/town/sim/hunters"
import { CROSSINGS, isOnLane } from "@/src/outside/town/sim/map/twisted"
import { TILE } from "@/src/outside/town/sim/place"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import type { Point } from "@/src/shared/sim/places"
import { at, by, driven, HERE, NEXT } from "./driving"
import { beginOut } from "./out"

/* The car that goes along the lanes, slowly, as if it looked for somebody. */

const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1)
/** In the woods between two lanes, where no light gets. */
const WOODS = by(HERE, 12, 12)
/** Longer than it is ever about */
const THROUGH = 2400
const soon = (where: Point, seed?: number) => {
  const { step } = at(where)
  return at(where, { carFrom: step + 1 }, seed)
}
const heartsOf = ({ yard }: SpotterState) => {
  const { hearts, blue } = yard.fighters.p1
  return hearts + (blue?.left ?? 0)
}
/** On the lane that goes east from there, on its way there. */
const onLane = (where: Point, more: Partial<Car> = {}): Car => ({
  ...{ ...where, way: 0, from: HERE, to: NEXT, came: at(HERE).step },
  ...more,
})

describe("when it comes", () => {
  const trips = SEEDS.map((seed) => {
    const out = beginOut(seed)
    const came: number[] = []
    const { bad } = HUNT.outdoors
    let wasThere = false
    driven(at(WOODS, { carFrom: out.hunt.carFrom }, seed), bad, (car, now) => {
      if (car && !wasThere) came.push(now.step - out.step)
      wasThere = car !== null
    })
    return came
  })

  it("is once or twice on a trip, and not in its first minute", () => {
    for (const came of trips) {
      expect(came.length).toBeGreaterThanOrEqual(1)
      expect(came.length).toBeLessThanOrEqual(2)
      expect(came[0]).toBeGreaterThan(60 * STEPS_PER_SECOND)
    }
  })

  it("is another moment on each", () => {
    const firsts = trips.map(([first]) => first)
    expect(new Set(firsts).size).toBeGreaterThan(SEEDS.length / 2)
    expect(Math.max(...firsts) - Math.min(...firsts)).toBeGreaterThan(
      30 * STEPS_PER_SECOND,
    )
  })
})

describe("where it goes", () => {
  const ways = SEEDS.map((seed) => {
    const all: Car[] = []
    let after: SpotterState | null = null
    driven(soon(WOODS, seed), THROUGH, (car, state) => {
      if (after) return
      if (car) all.push(car)
      else if (all.length > 0) after = state
    })
    return { all, next: after!.hunt.carFrom }
  })

  it("is along the lanes, without a jump, and out of the town again", () => {
    for (const { all, next } of ways) {
      expect(next).toBeGreaterThan(all[0].came + all.length)
      for (const [i, car] of all.entries()) {
        expect(isOnLane(car)).toBe(true)
        if (i > 0)
          expect(farBetween(car, all[i - 1])).toBeLessThanOrEqual(
            HUNT.car.speed * 1.01,
          )
      }
      for (const end of [all[0], all.at(-1)!])
        expect(
          Math.min(...CROSSINGS.map((each) => farBetween(each, end))),
        ).toBeGreaterThan(5 * TILE)
    }
  })

  it("turns at some crossings, and is about the part that the walker is in", () => {
    const isTurned = (all: readonly Car[]) =>
      new Set(all.map(({ to }) => to.x)).size > 1 &&
      new Set(all.map(({ to }) => to.y)).size > 1
    expect(ways.some(({ all }) => isTurned(all))).toBe(true)
    for (const { all } of ways)
      expect(
        Math.min(...all.map((car) => farBetween(car, WOODS))),
      ).toBeLessThan(HUNT.car.about)
  })

  it("doesn't know which lane the walker is on", () => {
    // Now it comes by at once, and now after it has been elsewhere.
    const passes = ways.map(({ all }) => {
      const at = all.findIndex((car) => farBetween(car, WOODS) < 14 * TILE)
      return at < 0 ? all.length : at
    })
    expect(Math.max(...passes) - Math.min(...passes)).toBeGreaterThan(
      15 * STEPS_PER_SECOND,
    )
  })
})

describe("its warning", () => {
  it("leaves time to get off the lane and out of the light at a walk", () => {
    const { tells, sees, speed } = HUNT.car
    const steps = (tells - sees.far) / speed
    expect(steps).toBeGreaterThanOrEqual(6 * STEPS_PER_SECOND)
    // From one side of a lane to behind what stands on the other
    const walks = (YARD.fighter.speed * RAID.paces.walks) / 100
    expect(steps * walks).toBeGreaterThan(2 * 6 * TILE)
  })

  it("is there from wherever it comes", () => {
    const places = [HERE, by(HERE, 20), by(CROSSINGS[0], 3), CROSSINGS[15]]
    for (const where of places)
      for (const seed of SEEDS.slice(0, 8)) {
        let heard: number | null = null
        let seen: number | null = null
        driven(soon(where, seed), THROUGH, (car, { step }) => {
          if (!car) return
          const far = farBetween(car, where)
          if (far < HUNT.car.tells) heard ??= step
          if (far < HUNT.car.sees.far) seen ??= step
        })
        if (seen !== null)
          expect(seen - heard!).toBeGreaterThanOrEqual(6 * STEPS_PER_SECOND)
      }
  })
})

describe("in its way", () => {
  it("one loses a heart, once, and none beside it", () => {
    const comes = (where: Point) =>
      driven(at(where, { car: onLane(by(HERE, 10)) }), 100)
    const hit = by(HERE, 14)
    expect(heartsOf(comes(hit))).toBe(heartsOf(at(hit)) - 1)
    expect(heartsOf(comes(by(hit, 0, 3)))).toBe(heartsOf(at(hit)))
  })

  it("nobody is hurt who runs into the back of it", () => {
    const car = onLane(by(HERE, 10))
    const behind = by(car, -HUNT.car.near / TILE / 2)
    const after = driven(at(behind, { car }), 1)
    expect(farBetween(after.yard.fighters.p1, after.hunt.car!)).toBeLessThan(
      HUNT.car.near,
    )
    expect(heartsOf(after)).toBe(heartsOf(at(behind)))
  })

  it("whoever hunts is run over, and who hears comes to look", () => {
    const hears = (where: Point) => {
      const state = at(WOODS, { car: onLane(by(HERE, 10)) })
      const foe = hunterOf("clay", where, 0, state.step)
      const mind = { ...foe.mind!, senses: "hears" as const }
      const foes = { it: { ...foe, mind } }
      return { ...state, yard: { ...state.yard, foes } }
    }
    expect(driven(hears(by(HERE, 14)), 60).yard.foes).toEqual({})
    const beside = driven(hears(by(HERE, 14, 6)), 40).yard.foes.it
    expect(isOnLane(beside.mind!.at!)).toBe(true)
  })
})

it("goes on as the rest of the game does", () => {
  const { step } = at(WOODS)
  const state = tickSpotter(at(WOODS, { carFrom: step }), {})
  expect(state.hunt.car).not.toBeNull()
  const after = tickSpotter(state, {}).hunt.car!
  expect(farBetween(after, state.hunt.car!)).toBeGreaterThan(0)
})
