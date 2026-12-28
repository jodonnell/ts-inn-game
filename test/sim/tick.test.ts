import { describe, expect, it } from "vitest"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frozenTick } from "./frozen"
import { fridayNight, NOBODY_COMES } from "./saturday"
import { withLowFire } from "./states"

const { hallwayEntrance, guestDestination } = innWorld.guestRooms["room-1"]

/** Nobody comes in, so nothing of the day is drawn in its first step. */
const begun = (seed: number, ...players: string[]): GameState =>
  withLowFire({ ...createGame(innWorld, { seed, players }), ...NOBODY_COMES })

const alone = begun(7, "ann")

const inDifferentRooms: GameState = {
  ...begun(8, "ann", "bob"),
  players: [
    { id: "ann", place: hallwayEntrance },
    { id: "bob", place: guestDestination },
  ],
}

/** Everyone starts next to a door, so pressing takes ann through it. */
const pressing: Inputs = {
  ann: { ...NO_INPUT, interactPressed: true, interactHeld: true },
}

/** Holding on its own changes nothing. */
const holding: Inputs = { ann: { ...NO_INPUT, interactHeld: true } }

describe.each([
  ["one player", alone],
  ["two players in different rooms", inDifferentRooms],
])("tick, with %s", (_, state) => {
  it("counts the step and leaves the old state alone", () => {
    const before = structuredClone(state)
    expect(frozenTick(innWorld, state, holding)).toEqual({
      ...before,
      step: 1,
      // Nobody has answered them yet.
      guests: before.guests.map((guest) => ({ ...guest, unanswered: 1 })),
    })
    expect(state).toEqual(before)
  })

  it("shares what didn't change", () => {
    expect(frozenTick(innWorld, state, holding).players).toBe(state.players)
  })

  it("goes on the same from a copy sent as JSON", () => {
    const copy = JSON.parse(JSON.stringify(state)) as GameState
    let [original, copied] = [state, copy]
    for (let i = 0; i < 5; i += 1) {
      original = frozenTick(innWorld, original, pressing)
      copied = frozenTick(innWorld, copied, pressing)
    }
    expect(original.step).toBe(5)
    expect(copied).toStrictEqual(original)
  })
})

describe("tick", () => {
  it("runs two games side by side without mixing them", () => {
    const run = (states: GameState[]) =>
      states.map((state) => tick(innWorld, state, pressing))
    const together = run(run([alone, inDifferentRooms]))
    expect(together).toEqual([
      ...run(run([alone])),
      ...run(run([inDifferentRooms])),
    ])
    expect(together.map(({ step }) => step)).toEqual([2, 2])
  })
})

it("keeps what a larger game has beside the inn, also by night", () => {
  const beside = { harbour: ["elsewhere"] }
  const sleepers = fridayNight(innWorld)
  for (const state of [alone, sleepers]) {
    const next = tick(innWorld, { ...state, ...beside }, {})
    expect(next).toHaveProperty("harbour", beside.harbour)
    expect({ ...next, ...beside }).toEqual({
      ...tick(innWorld, state, {}),
      ...beside,
    })
  }
})
