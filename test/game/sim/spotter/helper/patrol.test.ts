import { describe, expect, it } from "vitest"
import { isLit } from "@/src/game/sim/spotter/car"
import { CREW_IDS, crewIn } from "@/src/game/sim/spotter/crew"
import { saysOfFlight } from "@/src/game/sim/spotter/helper/flying"
import { createHelper } from "@/src/game/sim/spotter/helper/helper"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { Car, SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import { TILE } from "@/src/outside/town/sim/place"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { at, by, driven, HERE, NEXT } from "../driving"

/* What helpers do and say as the car comes, and once somebody gets out of it. */

const { step } = at(HERE)
/** On its way from one crossing to the next, so far along */
const carAt = (off: number, more: Partial<Car> = {}): Car => ({
  ...{ ...by(HERE, off), way: 0, from: HERE, to: NEXT, came: step },
  ...more,
})
const lineOf = (state: SpotterState) => saysOfFlight(state).line
/** The walker further on, on the lane that it comes along */
const ON_IT = by(HERE, 38)
const coming = at(ON_IT, { car: carAt(3) })

const played = (
  first: SpotterState,
  steps: number,
  inputOf: (state: SpotterState) => PlayerInput = () => NO_INPUT,
  each: (state: SpotterState) => void = () => {},
): SpotterState => {
  let state = first
  for (let i = 0; i < steps; i += 1) {
    state = tickSpotter(state, { p1: inputOf(state) })
    each(state)
  }
  return state
}

describe("one who flies", () => {
  it("says that it comes, and from where, while there is time to get away", () => {
    const { car } = coming.hunt
    expect(saysOfFlight(coming)).toEqual({
      ...{ line: "car", at: { x: car!.x, y: car!.y } },
    })
    // From wherever it comes, also round a corner
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      let [told, seen]: (number | null)[] = [null, null]
      const first = at(ON_IT, { carFrom: step + 1 }, seed)
      driven(first, 1400, (car, state) => {
        if (!car || seen !== null) return
        if (lineOf(state) === "car") told ??= state.step
        if (isLit(state, ON_IT)) seen = state.step
      })
      if (seen === null) continue
      expect(seen - told!).toBeGreaterThan(6 * STEPS_PER_SECOND)
    }
  })

  it("is quiet about it once it is past and drives away", () => {
    const past = at(by(HERE, 8), { car: carAt(30) })
    expect(lineOf(past)).not.toBe("car")
  })

  it("says that they get out, where that is, and then that they have gone", () => {
    const lines: string[] = []
    let last = at(by(HERE, 14), { car: carAt(6) })
    const hidden = by(HERE, 14, 14)
    for (let i = 0; i < 1500 && !lines.includes("gone"); i += 1) {
      const isOut = crewIn(last.yard).length > 0
      const { p1 } = last.yard.fighters
      const { hurt: _, ...unhurt } = p1
      void _
      const own = { ...unhurt, ...(isOut && hidden), hearts: 2 }
      const yard = { ...last.yard, fighters: { p1: own } }
      last = tickSpotter({ ...last, yard }, {})
      const { line, at: where } = saysOfFlight(last)
      if (line === "out") expect(where).toBeDefined()
      if (lines.at(-1) !== line) lines.push(line)
    }
    expect(lines[0]).toBe("car")
    expect(lines.slice(1, 3)).toEqual(["spots", "out"])
    expect(lines.at(-1)).toBe("gone")
    const later = played(last, 8 * STEPS_PER_SECOND)
    expect(lineOf(later)).not.toBe("gone")
  })

  it("says first that they are out, also if they come straight for the walker", () => {
    const stops = { since: step, at: by(HERE, 16), aim: 0 }
    const first = at(by(HERE, 16), { car: carAt(8, { stops }) })
    const lines: string[] = []
    let told = 0
    played(first, 8 * STEPS_PER_SECOND, undefined, (state) => {
      const { line } = saysOfFlight(state)
      if (line === "out") told += 1
      if (lines.at(-1) !== line) lines.push(line)
    })
    expect(lines.slice(0, 3)).toEqual(["spots", "out", "after"])
    // For long enough to be read
    expect(told).toBeGreaterThan(2 * STEPS_PER_SECOND)
  })
})

describe("one who walks", () => {
  /** They want to get to the far end of the lane that it comes along. */
  const goes = (first: SpotterState) => {
    const helper = createHelper("p1")
    helper.send(CROSSINGS[4], first)
    return helper
  }

  it("gets off the lane before it is there, waits, and goes on once it is past", () => {
    const helper = goes(coming)
    let spotted = false
    const waited: SpotterState[] = []
    played(coming, 14 * STEPS_PER_SECOND, helper.input, (state) => {
      const { car } = state.hunt
      spotted ||= car?.stops !== undefined
      if (helper.says(state)?.line === "hides") waited.push(state)
    })
    expect(spotted).toBe(false)
    expect(waited.length).toBeGreaterThan(STEPS_PER_SECOND)
    // It has come by, and they are on their way again.
    const { yard, hunt } = waited.at(-1)!
    expect(farBetween(yard.fighters.p1, hunt.car!)).toBeLessThan(
      HUNT.car.sees.far * 1.5,
    )
    const later = played(waited.at(-1)!, 60, helper.input)
    expect(helper.says(later)?.line).toBe("goes")
  })

  it("is hardly ever seen, whichever way it comes", () => {
    let [passes, spotted] = [0, 0]
    for (const seed of Array.from({ length: 16 }, (_, i) => i + 1)) {
      const first = at(ON_IT, { carFrom: step + 1 }, seed)
      const helper = goes(first)
      let was = false
      played(first, 700, helper.input, ({ hunt: { car }, yard }) => {
        const near = car && farBetween(car, yard.fighters.p1) < 16 * TILE
        if (near && !was) passes += 1
        was = Boolean(near)
        if (car?.stops && car.stops.since === step) spotted += 1
      })
    }
    expect(passes).toBeGreaterThan(4)
    expect(spotted).toBeLessThanOrEqual(1)
  })

  const out = (smokes: number): SpotterState => {
    const stops = { since: step, at: by(HERE, 16), aim: 0 }
    const first = at(by(HERE, 16), { car: carAt(8, { stops }) })
    const made = { owns: [], rounds: 0, smokes }
    return played(
      { ...first, refuge: { ...first.refuge, made } },
      HUNT.car.stops.beat + 1,
    )
  }

  it("throws smoke once they are out, if they have any", () => {
    const helper = createHelper("p1")
    const after = played(out(1), 3 * STEPS_PER_SECOND, helper.input)
    expect(CREW_IDS.some((id) => out(1).yard.foes[id])).toBe(true)
    expect(after.refuge.made!.smokes).toBe(0)
  })

  it("says so from when it has seen them on, whatever they do about it", () => {
    const helper = createHelper("p1")
    const stops = { since: step, at: by(HERE, 16), aim: 0 }
    const first = at(by(HERE, 16), { car: carAt(8, { stops }) })
    helper.input(first)
    expect(helper.says(first)?.line).toBe("hides")
    // Out of its way, and still seen
    const beside = at(by(HERE, 16, 3), { car: carAt(8, { stops }) })
    helper.input(beside)
    expect(helper.says(beside)?.line).toBe("runs")
    // Right beside them, so that they shoot
    const state = out(0)
    const foes = Object.fromEntries(
      crewIn(state.yard).map(([id, foe]) => [id, { ...foe, ...by(HERE, 10) }]),
    )
    helper.input({ ...state, yard: { ...state.yard, foes } })
    expect(helper.says(state)?.line).toBe("runs")
  })

  it("goes home otherwise, for as long as they are out", () => {
    const helper = createHelper("p1")
    const state = out(0)
    // With what is out of sight nothing is shot at.
    const foes = Object.fromEntries(
      crewIn(state.yard).map(([id, foe]) => [id, { ...foe, ...by(foe, -10) }]),
    )
    helper.input({ ...state, yard: { ...state.yard, foes } })
    expect(helper.says(state)?.line).toBe("runs")
  })
})
