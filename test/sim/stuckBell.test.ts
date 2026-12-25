import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import type { PlayerInput } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { bellAreaOf, STUCK_BELL, stickBell } from "@/src/sim/stuckBell"
import { stepTroubles } from "@/src/sim/troubles"
import { middleOf, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR, NOBODY_COMES } from "./saturday"
import { HOLD, PRESS } from "./states"

const { stuckBell: rules } = CONFIG
const game = createGame(world, { seed: 1, players: ["ann", "bob"] })
const AWAY = middleOf(world.rooms["manager-room"].floors[0])
const quiet: GameState = at(
  {
    ...{ ...game, ...NOBODY_COMES, guests: [], mud: [] },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    // Drawn already
    troubles: { random: 0, day: 2 },
    players: ["ann", "bob"].map((id) => ({ id, place: AWAY })),
  },
  2 * DAY + 12 * HOUR,
)
const withPlayer = (state: GameState, id: string, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === id ? { ...each, place } : each,
  ),
})
const stuck = stickBell(withPlayer(quiet, "ann", world.desk))
/** So many steps, with these keys pressed from the second on. */
const goOn = (
  from: GameState,
  steps: number,
  held?: Readonly<Record<string, PlayerInput>>,
) => {
  let state = from
  for (let i = 0; i < steps; i += 1) state = frozenTick(world, state, held)
  return state
}
const holds = (from: GameState, steps: number, ids = ["ann"]) => {
  const all = (input: PlayerInput) =>
    Object.fromEntries(ids.map((id) => [id, input]))
  return goOn(frozenTick(world, from, all(PRESS)), steps - 1, all(HOLD))
}
/** How many steps of holding it takes until the hold counts as work. */
const WORK_IN = CONFIG.tapSteps

describe("the bell of the desk that sticks", () => {
  it("is freed by who holds it still, from both sides of the desk", () => {
    const all = rules.goes * rules.goSteps + WORK_IN + 1
    const { behind } = world.counter!
    const { x } = middleOf(bellAreaOf(world)!)
    const inside = { x, y: behind.y + behind.height }
    for (const place of [world.desk, inside]) {
      const there = withPlayer(stuck, "ann", place)
      expect(holds(there, all / 2).bell).not.toBeNull()
      expect(holds(there, all).bell).toBeNull()
    }
  })

  it("keeps each go that was held to its end, and loses the one that wasn't", () => {
    const half = Math.floor(rules.goSteps / 2)
    const begun = holds(stuck, half)
    expect(begun.bell!.work).toBeGreaterThan(0)
    expect(goOn(begun, 1).bell!.work).toBeUndefined()
    const once = holds(stuck, rules.goSteps + half)
    expect(once.bell!.work).toBeGreaterThan(rules.goSteps)
    expect(goOn(once, 20).bell!.work).toBe(rules.goSteps)
  })

  it("isn't held still by who walks", () => {
    const walks = { ...HOLD, moveX: 1 } as const
    const begun = holds(stuck, WORK_IN + 5)
    expect(goOn(begun, 1, { ann: walks }).bell!.work).toBeUndefined()
  })

  it("isn't held by who talks to a guest", () => {
    const [ann] = stuck.players
    const holdOf = (player: typeof ann) =>
      interactionsOf(world, stuck, player, CONFIG).hold
    expect(holdOf(ann)?.id).toBe(STUCK_BELL)
    const talk = { guest: "gus", line: "checksOut", since: 0 } as const
    expect(holdOf({ ...ann, talk })?.id).not.toBe(STUCK_BELL)
  })

  it("is freed sooner by two", () => {
    const both = withPlayer(stuck, "bob", {
      ...world.desk,
      x: world.desk.x + CONFIG.unitsPerTile / 2,
    })
    const steps = (rules.goes * rules.goSteps) / 2 + WORK_IN + 1
    expect(holds(both, steps, ["ann", "bob"]).bell).toBeNull()
    expect(holds(both, steps).bell).not.toBeNull()
  })

  it("comes loose by itself in the end, with nobody there", () => {
    const { playFrom: _, ...left } = stuck
    void _
    const late = {
      ...{ ...left, playFrom: stuck.playFrom },
      bell: { since: stuck.step - rules.lasts + 2 },
    }
    expect(goOn(late, 1).bell).not.toBeNull()
    expect(goOn(late, 2).bell).toBeNull()
  })

  it("is kept by a save, which can't have one from later", () => {
    const begun = goOn(holds(stuck, rules.goSteps + 20), 1)
    for (const state of [stuck, begun]) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      expect(read).toMatchObject({ ok: true, state: { bell: state.bell } })
    }
    for (const bell of [
      { since: stuck.step + 1 },
      { since: 0, work: 0 },
      { since: 0, work: rules.goes * rules.goSteps },
    ])
      expect(stateOf({ ...stuck, bell }, world)).toBeNull()
  })
})

describe("the day on which it sticks", () => {
  const drawn = Array.from({ length: 80 }, (_, i) => {
    const day = CONFIG.troubles.fromDay + i
    const morning = at(
      { ...quiet, troubles: { random: 77 * i, day: day - 1 } },
      day * DAY + CONFIG.newDay + 1,
    )
    return { ...morning, ...stepTroubles(world, morning, CONFIG) }
  })

  it("comes now and then, by day, with nothing else", () => {
    const sticks = drawn.filter(({ troubles }) => troubles.bellAt !== undefined)
    expect(sticks.length).toBeGreaterThan(2)
    expect(sticks.length).toBeLessThan(drawn.length / 2)
    for (const { troubles } of sticks) {
      const { from, to } = CONFIG.troubles.bell.comes
      const minute = troubles.bellAt! - troubles.day * DAY
      expect(minute).toBeGreaterThanOrEqual(from)
      expect(minute).toBeLessThan(to)
      expect(troubles.rain ?? troubles.mouseAt).toBeUndefined()
    }
  })

  it("has it stick at that time", () => {
    const now = 2 * DAY + 12 * HOUR
    const due = { ...quiet, troubles: { ...quiet.troubles, bellAt: now + 1 } }
    expect(due.bell).toBeNull()
    expect(stateOf(due, world)).toBe(due)
    expect(goOn(due, 20).bell).not.toBeNull()
  })
})
