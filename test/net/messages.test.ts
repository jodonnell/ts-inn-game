import { expect, it } from "vitest"
import { inputIn, stateIn } from "@/src/net/messages"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

const state = createGame(innWorld, { seed: 1, players: ["ann"] })
const input = { ...NO_INPUT, moveX: 1 } as const

it("reads a state, and nothing else as one", () => {
  expect(stateIn({ kind: "state", state })).toBe(state)
  for (const other of [null, "state", { kind: "input", input }, { state }])
    expect(stateIn(other)).toBeNull()
})

it("reads an input, which is none if it is malformed", () => {
  expect(inputIn({ kind: "input", input })).toEqual(input)
  expect(inputIn({ kind: "input", input: { moveX: 5 } })).toEqual(NO_INPUT)
  for (const other of [null, "input", { kind: "state", state }, { input }])
    expect(inputIn(other)).toBeNull()
})
