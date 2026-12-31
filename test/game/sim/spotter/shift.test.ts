import { describe, expect, it } from "vitest"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { reachableIn } from "@/src/outside/town/sim/reachable"
import { spotBeside } from "@/src/outside/town/sim/searching"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { goneAlong, shifted, shiftLight } from "@/src/game/sim/spotter/shift"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import {
  BLOCKS,
  blockAt,
  CROSSINGS,
  slotsIn,
  toWorld,
  worldAreas,
} from "@/src/outside/town/sim/map/twisted"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { hunterOf } from "@/src/outside/town/sim/hunters"
import { NO_INPUT } from "@/src/shared/sim/input"
import { middleOf, type Point, type Rect } from "@/src/shared/sim/places"
import { beginOut } from "./out"

const TILE = 3200
const begun = beginOut()
const middle = CROSSINGS[5]
const at = (state: SpotterState, { x, y }: Point): SpotterState => {
  const { yard } = state
  const p1 = { ...yard.fighters.p1, x: Math.round(x), y: Math.round(y) }
  return { ...state, yard: { ...yard, foes: {}, fighters: { p1 } } }
}
const fighterAt = (state: SpotterState, to: Point) =>
  at(state, to).yard.fighters.p1
const played = (state: SpotterState, steps: number): SpotterState =>
  steps === 0 ? state : played(tickSpotter(state, {}), steps - 1)
const farFrom = ({ x, y, width, height }: Rect, to: Point) =>
  Math.hypot(
    Math.max(x - to.x, 0, to.x - x - width),
    Math.max(y - to.y, 0, to.y - y - height),
  )
const { first, between } = HUNT.shifts

/** The walker beside something that they have opened, with this in it. */
const beside = (state: SpotterState): SpotterState => {
  const map = mapOf(state.yard.map)
  const spot = map.spots.find(({ id }) => id.startsWith("ambulance"))!
  const { night } = state.town!
  const near = reachableIn(map).find(
    (each) => spotBeside(map, night!, fighterAt(state, each))?.id === spot.id,
  )!
  const there = at(state, near)
  const opened = {
    ...night!,
    lies: { ...night!.lies, [spot.id]: ["tins" as const] },
    uncovered: { [spot.id]: { shown: 1, took: 0 } },
    searches: {
      p1: { spot: spot.id, since: state.step, stands: true as const },
    },
  }
  return { ...there, town: { ...there.town!, night: opened } }
}

describe("a town that changes", () => {
  it("moves most of its places while the walker is on the ways between them", () => {
    const state = at({ ...begun, step: first }, middle)
    const before = slotsIn(state.yard.map)
    const after = slotsIn(played(state, between + 2).yard.map)
    const moved = after.filter((slot, i) => slot !== before[i])
    expect(moved.length).toBeGreaterThanOrEqual(3)
    expect(new Set(after).size).toBe(BLOCKS.length)
  })

  it("stays as it is around who is in one of its places, and at first", () => {
    const inside = toWorld(begun.yard.map, 1, BLOCKS[1].enter)
    const there = at({ ...begun, step: first }, inside)
    expect(played(there, between + 2).yard.map).toBe(begun.yard.map)
    const early = played(at(begun, middle), between + 2)
    expect(early.yard.map).toBe(begun.yard.map)
  })

  it("never moves what the walker could see, there or where it goes", () => {
    for (const from of CROSSINGS)
      for (let now = 0; now < 5; now += 1) {
        const { map } = begun.yard
        const next = shifted(map, from, 7, now)
        const [was, is] = [worldAreas(map), worldAreas(next)]
        const old = slotsIn(map)
        slotsIn(next).forEach((slot, i) => {
          if (slot === old[i]) return
          for (const area of [was[i], is[i]])
            expect(farFrom(area, from)).toBeGreaterThan(HUNT.sight)
        })
      }
  })

  it("changes again and again, but no sooner for what is taken", () => {
    const state = at({ ...begun, step: first }, middle)
    const once = played(state, between + 2)
    const { shiftsFrom } = once.hunt
    expect(shiftsFrom).toBeGreaterThan(once.step + 100)
    const taking = beside(once)
    expect(
      tickSpotter(taking, { p1: { ...NO_INPUT, choice: "take 0" } }).hunt
        .shiftsFrom,
    ).toBe(shiftsFrom)
  })

  it("takes along who hunts, if they are in what moves", () => {
    const state = at({ ...begun, step: first + between }, middle)
    const map = shifted(state.yard.map, middle, state.yard.seed, 0)
    const moved = slotsIn(map).findIndex(
      (slot, i) => slot !== slotsIn(state.yard.map)[i],
    )
    const it = toWorld(state.yard.map, moved, BLOCKS[moved].enter)
    const hunted: SpotterState = {
      ...state,
      yard: {
        ...state.yard,
        foes: { it: hunterOf("clay", it, 0, state.step) },
      },
      hunt: { ...state.hunt, between: between - 1 },
    }
    const next = tickSpotter(hunted, {})
    expect(next.yard.map).not.toBe(state.yard.map)
    const was = blockAt(state.yard.map, it)
    expect(blockAt(next.yard.map, next.yard.foes.it)).toBe(was)
  })
})

describe("who and what is about as the town changes", () => {
  const state = at({ ...begun, step: first + between }, middle)
  const { map } = state.yard
  const next = shifted(map, middle, state.yard.seed, 0)

  it("never ends up in the middle of a thing", () => {
    const firs = arenasOf(mapOf(next)).ways.things.filter(
      ({ kind }) => kind === "pine",
    )
    // Where a fir stands from now on, and nothing did before, nor any place
    const { things } = arenasOf(mapOf(map)).ways
    const fir = firs.find((each) => {
      const by = middleOf(each)
      return (
        blockAt(map, by) < 0 &&
        !things.some((thing) => farFrom(thing, by) < TILE)
      )
    })!
    const foes = {
      it: hunterOf("clay", middleOf(fir), 0, state.step),
    }
    const { it } = goneAlong({ ...state.yard, foes }, next).foes
    expect(farFrom(fir, it)).toBeGreaterThan(0)
    expect(farBetween(it, middleOf(fir))).toBeLessThan(3 * TILE)
  })

  it("has what somebody dropped in a place go along with it", () => {
    const moved = slotsIn(next).findIndex((slot, i) => slot !== slotsIn(map)[i])
    const lies = toWorld(map, moved, BLOCKS[moved].enter)
    const night = {
      ...state.town!.night!,
      drops: { eyes: { ...lies, what: "tins" as const } },
    }
    const dropped = {
      ...{ ...state, town: { ...state.town!, night } },
      hunt: { ...state.hunt, between: between - 1 },
    }
    const after = tickSpotter(dropped, {})
    expect(after.yard.map).not.toBe(map)
    expect(blockAt(after.yard.map, after.town!.night!.drops!.eyes)).toBe(moved)
  })
})

describe("the light that tells the pilot of it", () => {
  const { shiftsFrom } = begun.hunt
  const lightAt = (step: number) => shiftLight({ ...begun, step })

  it("is green at first, yellow shortly before it can move, and red from then on", () => {
    expect(lightAt(begun.step)).toBe("green")
    expect(lightAt(shiftsFrom - HUNT.shifts.warns - 1)).toBe("green")
    expect(lightAt(shiftsFrom - HUNT.shifts.warns)).toBe("yellow")
    expect(lightAt(shiftsFrom - 1)).toBe("yellow")
    expect(lightAt(shiftsFrom)).toBe("red")
    expect(lightAt(shiftsFrom + 500)).toBe("red")
  })

  it("is red until the town has moved, and green again right after it", () => {
    const state = at({ ...begun, step: first }, middle)
    const { map } = state.yard
    let next = state
    for (let i = 0; next.yard.map === map && i < 200; i += 1) {
      expect(shiftLight(next)).toBe("red")
      next = tickSpotter(next, {})
    }
    expect(next.yard.map).not.toBe(map)
    expect(shiftLight(next)).toBe("green")
  })
})
