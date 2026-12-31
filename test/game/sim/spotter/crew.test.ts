import { describe, expect, it } from "vitest"
import { CREW_IDS } from "@/src/game/sim/spotter/crew"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { Car, SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { into } from "@/src/outside/combat/sim/raid/noticing"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { farBetween, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import { dropOf } from "@/src/outside/town/sim/drops"
import { blockAt, CROSSINGS, isWoods } from "@/src/outside/town/sim/map/twisted"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { TILE } from "@/src/outside/town/sim/place"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { NO_INPUT } from "@/src/shared/sim/input"
import type { Point } from "@/src/shared/sim/places"
import { at, by, HERE, NEXT } from "./driving"

/* Those who get out of the car for whom it has seen. */

const from = by(HERE, 6)
const { step } = at(HERE)
const car: Car = { ...from, way: 0, from: HERE, to: NEXT, came: step }
const { stops, crew } = HUNT.car
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1)
const seconds = (many: number) => many * STEPS_PER_SECOND
const crewOf = ({ yard }: SpotterState) =>
  CREW_IDS.flatMap((id) => yard.foes[id] ?? [])

/** The whole game goes on until then, or for so long, with the walker where `goes` has them. */
const played = (
  first: SpotterState,
  isOver: (state: SpotterState) => boolean,
  most: number,
  goes: (walker: Point, state: SpotterState) => Point = (walker) => walker,
): SpotterState => {
  let state = first
  for (let i = 0; i < most && !isOver(state); i += 1) {
    const { p1 } = state.yard.fighters
    // Nobody is hurt, for it to go on.
    const { hurt: _, ...unhurt } = p1
    void _
    const { x, y } = goes(p1, state)
    const fighters = { p1: { ...unhurt, x, y, hearts: 2 } }
    state = tickSpotter({ ...state, yard: { ...state.yard, fighters } }, {})
  }
  return state
}
/** The walker before it, on the lane */
const before = (far: number, more: Partial<Car> = {}) =>
  at(by(from, far), { car: { ...car, ...more } })
const isOut = (state: SpotterState) => crewOf(state).length > 0
const isStopped = ({ hunt }: SpotterState) => hunt.car?.stops !== undefined
const isAway = ({ hunt }: SpotterState) => hunt.car?.leaves !== undefined
/** Deep in the woods, where nobody has seen them go. */
const HIDDEN = Array.from({ length: 200 }, (_, i) =>
  by(HERE, 6 + (i % 20), 14 + Math.floor(i / 20)),
).find((each) => isWoods(at(HERE).yard.map, each))!

const out = played(before(9), isOut, 100)

describe("who gets out", () => {
  it("is two, a beat after it has seen the walker", () => {
    const seen = played(before(9), isStopped, 100)
    expect(crewOf(seen)).toEqual([])
    expect(crewOf(out)).toHaveLength(2)
    const took = out.step - seen.step
    expect(took).toBeGreaterThanOrEqual(seconds(0.8))
    expect(took).toBeLessThanOrEqual(seconds(1.5))
  })

  it("goes by sight, to where the walker was seen", () => {
    for (const { mind } of crewOf(out)) {
      expect(mind!.senses).toBe("sees")
      expect(farBetween(mind!.at!, out.yard.fighters.p1)).toBeLessThan(TILE)
    }
    const chased = ({ yard }: SpotterState) =>
      CREW_IDS.some((id) => yard.foes[id]?.mind?.mood === "chases")
    expect(chased(played(out, chased, seconds(2)))).toBe(true)
  })

  it("stands on both sides of it, in no wall, and not right on top of the walker", () => {
    const { things } = arenasOf(mapOf(out.yard.map)).ways
    // Along each lane, and with the walker at any distance
    for (let i = 0; i < 60; i += 1) {
      const isUpright = i % 2 === 0
      const crossing = CROSSINGS[(i * 5) % 12]
      const off = 4 + (i % 30)
      const place = isUpright ? by(crossing, 0, off) : by(crossing, off)
      const way = isUpright ? 1024 : 0
      const far = 1.5 + (i % 5)
      const walker = isUpright ? by(place, 0, far) : by(place, far)
      const seen = { since: step - stops.beat, at: walker, aim: way }
      const state = tickSpotter(
        at(walker, { car: { ...car, ...place, way, stops: seen } }),
        {},
      )
      const both = crewOf(state)
      expect(both).toHaveLength(2)
      const [one, other] = both
      const [a, b] = isUpright
        ? [one.x - place.x, other.x - place.x]
        : [one.y - place.y, other.y - place.y]
      expect(a * b).toBeLessThan(0)
      for (const each of both) {
        expect(farBetween(each, place)).toBeLessThan(8 * TILE)
        expect(farBetween(each, walker)).toBeGreaterThan(crew.clear * 0.95)
        expect(
          things.some(
            ({ x, y, width, height }) =>
              each.x > x &&
              each.x < x + width &&
              each.y > y &&
              each.y < y + height,
          ),
        ).toBe(false)
      }
    }
  })

  it("isn't run over by it", () => {
    const later = played(
      out,
      () => false,
      30,
      () => HIDDEN,
    )
    expect(crewOf(later)).toHaveLength(2)
  })

  it("leaves nothing behind when shot", () => {
    const [, id] = CREW_IDS
    // One who would have something on them at the inn
    const seed = SEEDS.find((each) => dropOf(each, id) !== null)!
    const foe = out.yard.foes[id]
    const own = by(foe, 3)
    const { p1 } = out.yard.fighters
    let state: SpotterState = {
      ...out,
      yard: {
        ...out.yard,
        foes: { [id]: foe },
        fighters: { p1: { ...p1, ...own, rounds: 5 } },
      },
      town: { ...out.town!, night: { ...out.town!.night!, seed, drops: {} } },
    }
    for (let i = 0; i < 60 && state.yard.foes[id]; i += 1) {
      const { p1: walker } = state.yard.fighters
      const aim = wayTo(walker, state.yard.foes[id])
      const p1: FightingInput = { ...NO_INPUT, fight: { aim, fires: true } }
      state = tickSpotter(state, { p1 })
    }
    expect(state.yard.foes[id]).toBeUndefined()
    expect(Object.keys(state.town!.night!.drops ?? {})).toEqual([])
  })
})

describe("it lets go", () => {
  /** The walker is gone as soon as they are out. */
  const lost = (first: SpotterState = out) =>
    played(first, isAway, seconds(90), () => HIDDEN)

  it("once they have looked about for a while, and got in again", () => {
    let last = out
    const isBack = (state: SpotterState) => {
      if (crewOf(state).length > 0) last = state
      return isAway(state)
    }
    const after = played(out, isBack, seconds(90), () => HIDDEN)
    expect(isAway(after)).toBe(true)
    expect(crewOf(after)).toEqual([])
    const took = after.step - out.step
    expect(took).toBeGreaterThan(seconds(10))
    expect(took).toBeLessThan(seconds(40))
    // They are at the car as they get in.
    for (const each of crewOf(last))
      expect(farBetween(each, after.hunt.car!)).toBeLessThan(3 * TILE)
    // And it drives on, and out of the town.
    const gone = played(
      after,
      ({ hunt }) => !hunt.car,
      1500,
      () => HIDDEN,
    )
    expect(gone.hunt.car).toBeNull()
    expect(gone.hunt.carFrom).toBeGreaterThan(gone.step)
  })

  it("without who was shot, and by itself with nobody left", () => {
    const [first, second] = CREW_IDS
    const without = (ids: readonly string[]): SpotterState => ({
      ...out,
      yard: {
        ...out.yard,
        foes: Object.fromEntries(
          Object.entries(out.yard.foes).filter(([id]) => !ids.includes(id)),
        ),
      },
    })
    let isThere = false
    played(
      without([first]),
      (state) => {
        isThere ||= state.yard.foes[first] !== undefined
        return isAway(state)
      },
      seconds(90),
      () => HIDDEN,
    )
    expect(isThere).toBe(false)
    const alone = lost(without([first, second]))
    expect(isAway(alone)).toBe(true)
    expect(alone.step - out.step).toBeLessThan(seconds(5))
  })

  it("and stops for nobody any more, who only has to stay out of its way", () => {
    const away = lost()
    const { hunt } = played(
      away,
      () => false,
      60,
      (_, { hunt }) => (hunt.car ? by(hunt.car, 8) : HIDDEN),
    )
    expect(hunt.car!.stops).toBeUndefined()
  })

  it("of who is always in sight, too, after a while", () => {
    // They are never got at, and never lost.
    const after = played(out, isAway, crew.most + crew.last + 50, () =>
      by(from, 11),
    )
    expect(isAway(after)).toBe(true)
  })

  it("also of who has got into a house", () => {
    const { map } = out.yard
    const [house] = mapOf(map)
      .buildings.map(({ area }) => ({
        x: area.x + area.width / 2,
        y: area.y + area.height / 2,
      }))
      .filter((each) => blockAt(map, each) > 0)
    const after = played(out, isAway, seconds(60), () => house)
    expect(isAway(after)).toBe(true)
  })

  it("wherever they have got to meanwhile, as when the town moves", () => {
    for (const where of [CROSSINGS[0], CROSSINGS[15], HIDDEN]) {
      const foes = Object.fromEntries(
        Object.entries(out.yard.foes).map(([id, foe]) => {
          const mind = into(foe.mind!, "hunts", out.step)
          return [id, { ...foe, ...where, mind }]
        }),
      )
      const after = lost({ ...out, yard: { ...out.yard, foes } })
      expect(isAway(after)).toBe(true)
      expect(crewOf(after)).toEqual([])
    }
  })
})

it("is over with the trip", () => {
  const fallen = { ...out, step: out.step + 1000 }
  const yard = {
    ...out.yard,
    phase: { kind: "lost" as const, since: out.step },
  }
  const home = tickSpotter({ ...fallen, yard }, {})
  expect(home.refuge.phase).not.toBe("out")
  expect(home.hunt.car).toBeNull()
})
