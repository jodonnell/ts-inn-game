import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { NEW_INSPECTOR } from "@/src/sim/inspector"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { at, DAY, fridayNight, HOUR } from "./saturday"
import { PRESS } from "./states"

const { inspector: rules } = CONFIG
const { stalls } = rules
const day = CONFIG.troubles.fromDay

/** The inspector in the middle of the hallway, with a player beside them. */
const met = (changes: Partial<GameState> = {}): GameState => {
  const night = at(fridayNight(world), day * DAY + 11 * HOUR)
  // Clear of all doors, and of what stands along the wall
  const { x } = world.rooms.hallway.markers["room-2-door"]
  const place = {
    x: x + 5 * CONFIG.unitsPerTile,
    y: world.rooms.hallway.markers["room-2-door"].y,
  }
  return {
    ...{ ...night, guests: [] },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    maid: { ...night.maid, day },
    players: night.players.map((player) => ({ ...player, place })),
    inspector: { ...NEW_INSPECTOR, place },
    ...changes,
  }
}
const withCup = (): Partial<GameState> => ({
  cups: { "cup-1": { kind: "carried", by: "ann" } },
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap
const after = (state: GameState, steps: number, inputs: Inputs = {}) => {
  let now = tick(world, state, inputs)
  for (let i = 1; i < steps; i += 1) now = tick(world, now, {})
  return now
}
const pressed = (state: GameState) => after(state, 1, { ann: PRESS })
/** For how many steps they stay where they are from a state on. */
const staysFor = (state: GameState): number => {
  let [now, steps] = [state, 0]
  while (now.inspector!.place.x === state.inspector!.place.x) {
    now = tick(world, now, {})
    steps += 1
    if (steps > 10_000) throw new Error("They never go on")
  }
  return steps
}
/** The state without what has been said, for somebody to speak to them again. */
const quiet = (state: GameState): GameState => {
  const { says: _, stalled: __, ...inspector } = state.inspector!
  void [_, __]
  const players = state.players.map(({ said: _, ...player }) => {
    void _
    return player
  })
  const [{ place }] = players
  return { ...state, players, inspector: { ...inspector, place } }
}

describe("stalling the inspector", () => {
  it("takes a press beside them, and has them talk for a while", () => {
    const state = met()
    expect(staysFor(state)).toBe(1)
    expect(tapOf(state)).toEqual({ kind: "stall", by: "chat" })
    const talking = pressed(state)
    expect(stateOf(talking, world)).toBe(talking)
    expect(talking.players[0].said).toBeDefined()
    expect(staysFor(talking)).toBeGreaterThanOrEqual(stalls.chat.steps - 1)
    // They talk on by themselves, and nothing more is to be had from them meanwhile.
    expect(tapOf(talking)).toBeNull()
  })

  it("buys enough time to sweep a cobweb and mend a board, for one alone", () => {
    const { cobweb, board } = CONFIG
    expect(stalls.chat.steps).toBeGreaterThan(
      2 * (cobweb.workSteps + board.workSteps),
    )
  })

  it("works with coffee, for longer, which they drink", () => {
    const state = met(withCup())
    expect(tapOf(state)).toEqual({ kind: "stall", by: "coffee" })
    const drinking = pressed(state)
    expect(drinking.cups).toEqual({})
    expect(stateOf(drinking, world)).toBe(drinking)
    expect(staysFor(drinking)).toBeGreaterThan(staysFor(pressed(met())))
  })

  it.each([
    ["chat", {}],
    ["coffee", withCup()],
  ] as const)("works only so often: %s", (by, changes) => {
    let state = met(changes)
    for (let i = 0; i < stalls[by].times; i += 1) {
      state = quiet({ ...pressed(state), ...changes })
      expect(state.inspector!.stalls?.[by]).toBe(i + 1)
    }
    const refused = pressed(state)
    expect(refused.inspector!.stalled).toBeUndefined()
    expect(refused.inspector!.says).toBeDefined()
    expect(refused.inspector!.stalls).toEqual(state.inspector!.stalls)
    expect(refused.cups).toEqual({ ...state.cups })
    expect(staysFor(refused)).toBe(1)
  })

  it("isn't had while they write, nor once they are on their way out", () => {
    const state = met()
    const { inspector } = state
    const says = { line: "inspectorFines", since: 1 } as const
    for (const busy of [{ writes: 5 }, { says }]) {
      const now = { ...state, inspector: { ...inspector!, ...busy } }
      expect(tapOf(now)).toBeNull()
    }
  })
})
