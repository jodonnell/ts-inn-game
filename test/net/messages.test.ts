import { expect, it } from "vitest"
import { inputIn, stateIn } from "@/src/net/messages"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

const state = createGame(innWorld, { seed: 1, players: ["ann"] })
const used = { input: 3, ahead: 1 }
const input = { ...NO_INPUT, moveX: 1 } as const

it("reads a state and which inputs it has used, and nothing else as one", () => {
  const read = stateIn({ kind: "state", state, used, more: 1 })
  expect(read).toStrictEqual({ state, used })
  expect(read?.state).toBe(state)
  for (const other of [
    ...[null, "state", { kind: "input", input }, { state, used }],
  ])
    expect(stateIn(other)).toBeNull()
})

it("reads no state that this inn can't have", () => {
  const [ann] = state.players
  const lost = { ...ann, place: { ...ann.place, map: "attic" } }
  expect(stateIn({ kind: "state", used })).toBeNull()
  expect(stateIn({ kind: "state", state: { step: 1 }, used })).toBeNull()
  expect(
    stateIn({ kind: "state", state: { ...state, players: [lost] }, used }),
  ).toBeNull()
})

it("reads no state that doesn't say which inputs it has used", () => {
  for (const wrong of [
    ...[undefined, null, 3, {}, { input: 3 }, { input: -1, ahead: 0 }],
    ...[
      { input: 1.5, ahead: 0 },
      { input: 1, ahead: "1" },
    ],
  ])
    expect(stateIn({ kind: "state", state, used: wrong })).toBeNull()
})

it("reads an input and its number", () => {
  const message = { kind: "input", number: 3, input }
  expect(inputIn(message)).toStrictEqual({ number: 3, input })
  const answer = { ...input, choice: "noRoomTonight" }
  expect(inputIn({ ...message, input: answer })?.input).toEqual(answer)
})

it("reads no input that is malformed", () => {
  const message = { kind: "input", number: 3, input }
  for (const other of [
    ...[null, "input", { kind: "state", state }, { input }],
    { kind: "input", number: 3 },
    { ...message, input: { moveX: 5 } },
    { ...message, input: { ...input, choice: "x" } },
    { ...message, input: { ...input, choice: "x".repeat(100_000) } },
    ...[undefined, 0, -1, 1.5, "3", 2 ** 60].map((number) => ({
      ...message,
      number,
    })),
  ])
    expect(inputIn(other)).toBeNull()
})

it("lets nobody say of their own input that it only stands in for one", () => {
  const late = { ...input, isLate: true }
  expect(
    inputIn({ kind: "input", number: 1, input: late })?.input,
  ).toStrictEqual(input)
})
