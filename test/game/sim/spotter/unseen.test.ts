import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/spotter/check"
import { hunterAt } from "@/src/game/sim/spotter/hunters"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { isHeld } from "@/src/game/sim/spotter/unseen"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { blockAt, CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import type { Point } from "@/src/shared/sim/places"
import { beginOut } from "./out"

/* What only the pilot sees: traps on the lanes, and the slow one. */

const TILE = 3200
const EAST: PlayerInput = { ...NO_INPUT, moveX: 1 }
const [, , , , LANE] = CROSSINGS
const begun = beginOut()
type Hunt = SpotterState["hunt"]
/** The walker on a lane, with nothing about but what is asked for. */
const onLane = (hunt: Partial<Hunt>): SpotterState => {
  const { p1 } = begun.yard.fighters
  return {
    ...begun,
    // Nobody comes for a long while.
    refuge: { ...begun.refuge, since: begun.step + 1e6 },
    yard: { ...begun.yard, foes: {}, fighters: { p1: { ...p1, ...LANE } } },
    hunt: { ...begun.hunt, shiftsFrom: 1e6, traps: [], slow: null, ...hunt },
  }
}
const played = (
  state: SpotterState,
  steps: number,
  input: PlayerInput = NO_INPUT,
): SpotterState => {
  let next = state
  for (let i = 0; i < steps; i += 1) next = tickSpotter(next, { p1: input })
  return next
}
const walkerIn = (state: SpotterState) => state.yard.fighters.p1
const east = (from: Point, tiles: number) => ({
  ...{ x: from.x + tiles * TILE, y: from.y },
})

describe("traps", () => {
  it("lie on the lanes, elsewhere on each trip, and none where one comes out", () => {
    const { traps } = begun.hunt
    expect(traps).toHaveLength(HUNT.traps.many)
    for (const trap of traps) {
      expect(blockAt(begun.yard.map, trap)).toBe(-1)
      expect(farBetween(trap, walkerIn(begun))).toBeGreaterThan(5 * TILE)
    }
    expect(beginOut(6).hunt.traps).not.toEqual(traps)
  })

  it("shut on who walks into them, and hold them for a while", () => {
    const before = onLane({ traps: [east(LANE, 1)] })
    const caught = played(before, 20, EAST)
    expect(isHeld(caught)).toBe(true)
    const { x } = walkerIn(played(caught, 5, EAST))
    expect(walkerIn(played(caught, 15, EAST)).x).toBe(x)
    const free = played(caught, HUNT.traps.holds + 20, EAST)
    expect(isHeld(free)).toBe(false)
    expect(walkerIn(free).x).toBeGreaterThan(x + TILE)
  })

  it("can't be rolled out of", () => {
    const caught = played(onLane({ traps: [LANE] }), 10)
    const rolls = { ...EAST, fight: { aim: 0, way: 0, rolls: true as const } }
    expect(walkerIn(played(caught, 10, rolls))).toMatchObject(LANE)
  })

  it("have who hears come and look", () => {
    const at = east(LANE, 12)
    const state = onLane({ traps: [LANE] })
    const foes = { ears: hunterAt("ears", at, 0, state.step) }
    const loud = { ...state, yard: { ...state.yard, foes } }
    const after = played(loud, 2).yard.foes.ears
    expect(farBetween(after.mind!.at!, LANE)).toBeLessThan(TILE)
  })
})

describe("the slow one", () => {
  /** Also the one that one has for having eaten */
  const heartsIn = (state: SpotterState) =>
    walkerIn(state).hearts + (walkerIn(state).blue?.left ?? 0)

  it("comes from far away once one has been out for a while", () => {
    expect(begun.hunt.slow).toBeNull()
    const { since } = begun.refuge
    const late = { ...begun, step: since + HUNT.slow.comes }
    const { slow } = tickSpotter(late, {}).hunt
    expect(farBetween(slow!, walkerIn(late))).toBeGreaterThan(HUNT.far / 2)
  })

  it("goes for the walker wherever they are, but slower than they walk", () => {
    const from = east(LANE, 10)
    const after = played(onLane({ slow: from }), 40).hunt.slow!
    expect(farBetween(after, LANE)).toBeLessThan(farBetween(from, LANE))
    const walks = (RAID_YARD.fighter.speed * RAID_YARD.paces!.walks) / 100
    expect(HUNT.slow.speed).toBeLessThan(walks / 2)
  })

  it("takes a heart from who it gets to, and is gone for a while", () => {
    const state = onLane({ slow: east(LANE, 2) })
    const touched = played(state, 60)
    expect(heartsIn(touched)).toBe(heartsIn(state) - 1)
    expect(touched.hunt.slow).toBeNull()
  })

  it("can be the end of one", () => {
    const state = onLane({ slow: LANE })
    const { blue: _, ...p1 } = state.yard.fighters.p1
    void _
    const fighters = { p1: { ...p1, hearts: 1 } }
    const weak = { ...state, yard: { ...state.yard, fighters } }
    const down = tickSpotter(weak, {})
    expect(walkerIn(down).down).toBeDefined()
    expect(played(down, 400).refuge).toMatchObject({ fell: true })
  })
})

it("comes over the network with all of it", () => {
  const state = onLane({
    ...{ slow: east(LANE, 2), traps: [{ ...LANE, shut: 3 }, east(LANE, 5)] },
  })
  expect(stateOf(JSON.parse(JSON.stringify(state)))).toEqual(state)
})
