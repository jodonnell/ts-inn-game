import { describe, expect, it } from "vitest"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frozenTick } from "./frozen"
import { fridayNight } from "./saturday"
import { withLowFire } from "./states"

const { hallwayEntrance, guestDestination } = innWorld.guestRooms["room-1"]

const alone = withLowFire(createGame(innWorld, { seed: 7, players: ["ann"] }))

const inDifferentRooms: GameState = {
  ...withLowFire(createGame(innWorld, { seed: 8, players: ["ann", "bob"] })),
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

it("keeps what a larger game has beside the inn, also in the opening and by night", () => {
  const beside = { harbour: ["elsewhere"] }
  const sleepers = fridayNight(innWorld)
  const scene = createGame(innWorld, { seed: 7, players: ["ann"], scene: true })
  for (const state of [alone, scene, sleepers]) {
    const next = tick(innWorld, { ...state, ...beside }, {})
    expect(next).toHaveProperty("harbour", beside.harbour)
    expect({ ...next, ...beside }).toEqual({
      ...tick(innWorld, state, {}),
      ...beside,
    })
  }
})
