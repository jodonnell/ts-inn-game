import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/spotter/check"
import {
  boardAt,
  codeOf,
  COLOURS,
  digitOf,
  SIGNS,
} from "@/src/game/sim/spotter/lock"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { hunterAt } from "@/src/game/sim/spotter/hunters"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { spotterRules } from "@/src/game/session/spotter/rules"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { blockAt } from "@/src/outside/town/sim/map/twisted"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { beginOut } from "./out"

/* The door locks behind who goes out: they find what is painted, and the pilot makes the code of it. */

const TILE = 3200
const begun = beginOut()
const calm = (state: SpotterState): SpotterState => ({
  ...state,
  refuge: { ...state.refuge, since: state.step + 1e6 },
  hunt: { ...state.hunt, shiftsFrom: 1e6, traps: [], slowFrom: 1e6 },
})
const at = (state: SpotterState, place: Point): SpotterState => {
  const { p1 } = state.yard.fighters
  const fighters = { p1: { ...p1, x: place.x, y: place.y } }
  return { ...state, yard: { ...state.yard, fighters } }
}
const start = calm(begun)
const door = (state: SpotterState) => middleOf(mapOf(state.yard.map).home.door)
const wait = (state: SpotterState, steps: number) => {
  let next = state
  for (let i = 0; i < steps && next.refuge.phase === "out"; i += 1)
    next = tickSpotter(next, {})
  return next
}
const types = (state: SpotterState, code: string, id = "p2") =>
  tickSpotter(state, { [id]: { ...NO_INPUT, choice: `code:${code}` } })
const code = codeOf(begun.hunt.lock!)
const wrong = code === "1111" ? "2222" : "1111"

describe("what is painted", () => {
  it("is at two places of the town, neither of them home", () => {
    const { boards } = begun.hunt.lock!
    const [one, other] = boards.map((_, i) =>
      blockAt(begun.yard.map, boardAt(begun, i), 2),
    )
    expect(one).toBeGreaterThan(0)
    expect(other).toBeGreaterThan(0)
    expect(one).not.toBe(other)
  })

  it("makes a code only together with the table, which is another on each trip", () => {
    const lock = begun.hunt.lock!
    const { signs, colours, table } = lock
    expect(code).toMatch(/^[1-9]{4}$/)
    expect(
      signs.map((sign, i) => digitOf(lock, sign, colours[i])).join(""),
    ).toBe(code)
    expect(table).toHaveLength(SIGNS.length * COLOURS.length)
    expect(beginOut(6).hunt.lock!.table).not.toEqual(table)
    // Neither all signs nor the table give it away by themselves.
    for (const sign of SIGNS.keys())
      expect(new Set(COLOURS.map((_, i) => digitOf(lock, sign, i))).size).toBe(
        COLOURS.length,
      )
  })

  it("is read by who walks up to it, for good", () => {
    expect(start.hunt.lock!.boards.map(({ isRead }) => isRead)).toEqual([
      false,
      false,
    ])
    const there = tickSpotter(at(start, boardAt(start, 1)), {})
    const away = tickSpotter(at(there, door(there)), {})
    expect(away.hunt.lock!.boards.map(({ isRead }) => isRead)).toEqual([
      false,
      true,
    ])
  })
})

describe("the door", () => {
  it("lets nobody in while it is locked, however long they stand there", () => {
    expect(wait(at(start, door(start)), 100).refuge.phase).toBe("out")
  })

  it("keeps out who runs at it", () => {
    const { home, buildings } = mapOf(start.yard.map)
    const { area } = buildings.find(({ id }) => id === "diner")!
    const runs = { ...NO_INPUT, moveY: -1 as const, runs: true as const }
    let state = at(start, home.starts[0])
    for (let i = 0; i < 80; i += 1) state = tickSpotter(state, { p1: runs })
    const { x, y } = state.yard.fighters.p1
    expect(farBetween({ x, y }, door(state))).toBeLessThan(4 * TILE)
    expect(
      x > area.x &&
        x < area.x + area.width &&
        y > area.y &&
        y < area.y + area.height,
    ).toBe(false)
  })

  it("opens by the code, and lets them in", () => {
    const open = types(start, code)
    expect(open.hunt.lock!.isOpen).toBe(true)
    expect(wait(at(open, door(open)), 100).refuge.phase).toBe("evening")
  })

  it("only takes it from the pilot", () => {
    expect(types(start, code, "p1").hunt.lock!.isOpen).toBe(false)
  })

  it("buzzes at a wrong one, draws who hears, and takes none for a while", () => {
    const home = door(start)
    const by = { x: home.x, y: home.y + 12 * TILE }
    const foes = { ears: hunterAt("ears", by, 0, start.step) }
    const loud = { ...start, yard: { ...start.yard, foes } }
    const buzzed = types(loud, wrong)
    expect(buzzed.hunt.lock!.isOpen).toBe(false)
    expect(farBetween(buzzed.yard.foes.ears.mind!.at!, home)).toBeLessThan(TILE)
    expect(types(buzzed, code).hunt.lock!.isOpen).toBe(false)
    const later = wait(buzzed, HUNT.lock.rests)
    expect(types(later, code).hunt.lock!.isOpen).toBe(true)
  })

  it("isn't locked for who has no pilot", () => {
    expect(beginOut(5, ["p1"]).hunt.lock).toBeNull()
  })
})

it("comes over the network, with what is typed", () => {
  const state = types(start, wrong)
  expect(stateOf(JSON.parse(JSON.stringify(state)))).toEqual(state)
  expect(spotterRules.isChoice("code:1234")).toBe(true)
  for (const choice of ["code:123", "code:12345", "code:0x12", "code:"])
    expect(spotterRules.isChoice(choice)).toBe(false)
})
