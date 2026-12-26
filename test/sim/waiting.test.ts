import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { quietInn as innWorld } from "../quietInn"
import type { GameState, Guest } from "@/src/sim/state"
import { BY_GUEST, IN_ROOM_1, gameWith } from "../ui/inn"
import { frozenTick } from "./frozen"
import { withLowFire } from "./states"

const [opening] = gameWith({}).guests

/** Ann stands near the guest, and Bob is in another room. */
const gameOf = (change: Partial<Guest> = {}): GameState =>
  withLowFire(
    gameWith(
      { ann: { place: BY_GUEST }, bob: { place: IN_ROOM_1 } },
      { guests: [{ ...opening, ...change }] },
    ),
  )
const after = (
  steps: number,
  start: GameState,
  inputs: Inputs = {},
  config = CONFIG,
) => {
  let state = start
  for (let i = 0; i < steps; i += 1)
    state = frozenTick(innWorld, state, inputs, config)
  return state
}
const waited = ({ guests }: GameState) => guests.map(({ waited }) => waited)

const press = { ann: { ...NO_INPUT, interactPressed: true } }

describe("how long a guest has waited at the desk", () => {
  it("is nothing as soon as somebody first talks to them", () => {
    const talking = after(1, gameOf(), press)
    expect(talking.players[0].talk?.line).toBe("needsRoom")
    expect(waited(talking)).toEqual([0])
  })

  it("is nothing as soon as they first speak to somebody themselves", () => {
    const talking = after(1, gameOf())
    expect(talking.players[0].talk?.line).toBe("needsRoom")
    expect(waited(talking)).toEqual([0])
  })

  it("is every step in which they wait for a room from then on", () => {
    const answered = { waited: 0, answer: "given" } as const
    expect(waited(after(50, gameOf(answered)))).toEqual([50])
  })

  it("stands still while somebody talks to them", () => {
    const talking = after(20, after(1, gameOf({ waited: 7 }), press))
    expect(talking.players[0].talk).toBeDefined()
    expect(waited(talking)).toEqual([7])
  })

  it("goes on while they wait for an answer to a complaint", () => {
    const back = { room: "room-1", wrong: "both", waited: 7 } as const
    const start = gameOf({ ...back, plan: "complain", answer: "given" })
    expect(waited(after(10, start))).toEqual([17])
  })

  it("is counted no further than what is long", () => {
    const config = { ...CONFIG, longWaitSteps: 12 }
    const answered = { waited: 0, answer: "given" } as const
    const long = after(12, gameOf(answered), {}, config)
    expect(waited(long)).toEqual([12])
    expect(waited(after(1, long, {}, config))).toEqual([12])
  })

  it("doesn't start before anybody has talked to them, in the scene or after", () => {
    // Nobody comes near them.
    const start = gameWith(
      { ann: { place: IN_ROOM_1 }, bob: { place: IN_ROOM_1 } },
      { guests: [opening] },
    )
    expect(waited(after(500, start))).toEqual([null])
    const scene = after(500, { ...start, playFrom: null })
    expect(scene.playFrom).not.toBeNull()
    expect(waited(scene)).toEqual([null])
  })

  it.each(["walk", "inspect", "return", "stay"] as const)(
    "stands still while they %s",
    (plan) => {
      // Nowhere they go is so near that they get there in five steps.
      const there = { place: IN_ROOM_1, room: "room-1", wrong: "both" } as const
      const next = after(5, gameOf({ ...there, plan, waited: 7 }))
      expect(next.guests[0]).toMatchObject({ plan, waited: 7 })
    },
  )
})
