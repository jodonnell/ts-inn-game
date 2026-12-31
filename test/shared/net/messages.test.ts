import { describe, expect, it } from "vitest"
import { changeOf } from "@/src/shared/net/changes"
import * as messages from "@/src/shared/net/messages"
import { NO_INPUT } from "@/src/shared/sim/input"
import { toyRules } from "../session/toyGame"

const stateIn = (message: unknown) => messages.stateIn(message, toyRules)
const inputIn = (message: unknown) => messages.inputIn(message, toyRules)
const createStateReader = () => messages.createStateReader(toyRules)

const state = toyRules.begin({ seed: 1, players: ["ann"] })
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

it("reads no state that the game can't have", () => {
  const [ann] = state.players
  const lost = { ...ann, count: "many" }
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

describe("what reads one state after another", () => {
  const next = { ...state, step: state.step + 1 }
  const whole = { kind: "state", state, used }
  const change = { kind: "change", change: changeOf(state, next), used }

  it("puts a change to the state before it", () => {
    const read = createStateReader()
    expect(read(whole)).toStrictEqual({ state, used })
    expect(read(change)).toStrictEqual({ state: next, used })
  })

  it("makes nothing of a change with no state before it", () => {
    expect(createStateReader()(change)).toBeNull()
  })

  it("checks the state that comes of a change as any other", () => {
    const read = createStateReader()
    read(whole)
    const lost = { ...state, players: [{ ...state.players[0], count: null }] }
    const wrong = { ...change, change: changeOf(state, lost) }
    expect(read(wrong)).toBeNull()
    expect(read({ ...change, change: null })).toBeNull()
    expect(read({ ...change, used: null })).toBeNull()
  })

  it("loses nothing of what follows a state that was refused", () => {
    const read = createStateReader()
    read(whole)
    const lost = { ...state, step: -1 }
    expect(read({ ...change, change: changeOf(state, lost) })).toBeNull()
    const back = { ...change, change: changeOf(lost, next) }
    expect(read(back)).toStrictEqual({ state: next, used })
  })

  it("leaves other messages alone", () => {
    const read = createStateReader()
    read(whole)
    expect(read({ kind: "input", input })).toBeNull()
    expect(read(null)).toBeNull()
    expect(read(change)).toStrictEqual({ state: next, used })
  })
})

it("reads an input and its number", () => {
  const message = { kind: "input", number: 3, input }
  expect(inputIn(message)).toStrictEqual({ number: 3, input })
  const answer = { ...input, choice: "yes" }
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

it.each([{ isLate: true }, { away: "forGood" }])(
  "lets nobody say of their own input what only the host can: %o",
  (more) => {
    const sent = { ...input, ...more }
    expect(
      inputIn({ kind: "input", number: 1, input: sent })?.input,
    ).toStrictEqual(input)
  },
)
