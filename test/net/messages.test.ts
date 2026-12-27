import { describe, expect, it } from "vitest"
import { changeOf } from "@/src/shared/net/changes"
import { joinIn, readName, readyIn, roomIn } from "@/src/shared/net/messages"
import { createStateReader, inputIn, stateIn } from "../session/ofInn"
import { createToken } from "@/src/shared/net/rooms"
import { CONFIG } from "@/src/sim/config"
import { endIdOf, extrasIn } from "@/src/sim/extras"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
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
    const lost = { ...state, players: [{ ...state.players[0], place: null }] }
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
  // To a guest, and what is picked at the end of the day
  for (const choice of [
    "noRoomTonight",
    "weHaveRoom",
    "rightWithYou",
    "goOn",
    "payMortgage",
    "goodNight",
    ...itemsIn(CONFIG),
    ...innItemsIn(CONFIG),
    ...extrasIn(CONFIG).flatMap((id) => [id, endIdOf(id)]),
    ...Object.keys(innWorld.guestRooms).map((room) => `repair:${room}`),
  ]) {
    const answer = { ...input, choice }
    expect(inputIn({ ...message, input: answer })?.input).toEqual(answer)
  }
})

it("reads no input that is malformed", () => {
  const message = { kind: "input", number: 3, input }
  for (const other of [
    ...[null, "input", { kind: "state", state }, { input }],
    { kind: "input", number: 3 },
    { ...message, input: { moveX: 5 } },
    { ...message, input: { ...input, choice: "x" } },
    { ...message, input: { ...input, choice: "repair:lobby" } },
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

it.each([
  ["Ana", "Ana"],
  ["  José  María ", "José María"],
  ["one\ntwo\tthree", "one two three"],
  ["a name that goes on and on", "a name that goes on"],
  ["🙂".repeat(30), "🙂".repeat(20)],
  // Text that runs backwards, or can't be seen, or climbs over its neighbours
  ["\u202eAna\u0000\u200b\ud800", "Ana"],
  ["e" + "\u0301".repeat(50), "e\u0301\u0301"],
  ["<b>$t(play) {{x}}", "<b>$t(play) {{x}}"],
  ["x".repeat(100), "x".repeat(20)],
  ["   ", ""],
  // Blank letters, which aren't spaces
  ["\u3164", ""],
  ["\u2800\u2800", ""],
  ["\u115f\u1160\uffa0", ""],
  ["\u034f", ""],
  ["Ana\u3164", "Ana"],
])("reads a name that can be shown from %j", (sent, name) => {
  expect(readName(sent)).toBe(name)
})

it("reads no name in what isn't text", () => {
  for (const sent of [undefined, null, 5, {}, ["Ana"]])
    expect(readName(sent)).toBe("")
})

it("reads who asks for a place, whatever they call themselves", () => {
  const token = createToken()
  expect(joinIn({ kind: "join", token, name: " Ana " })).toStrictEqual({
    ...{ token, name: "Ana" },
  })
  expect(joinIn({ kind: "join", token })).toStrictEqual({ token, name: "" })
  for (const wrong of [
    ...[undefined, null, 5, "", "x", `${token}A`, token.toLowerCase()],
    [token],
  ])
    expect(joinIn({ kind: "join", token: wrong, name: "Ana" })).toBeNull()
  expect(joinIn({ kind: "ready", token, name: "Ana" })).toBeNull()
})

it("reads whether a player is ready", () => {
  expect(readyIn({ kind: "ready", isReady: true })).toBe(true)
  expect(readyIn({ kind: "ready", isReady: false })).toBe(false)
  for (const other of [null, { kind: "ready", isReady: 1 }, { isReady: true }])
    expect(readyIn(other)).toBeNull()
})

it("reads how it is in the room", () => {
  const game = createToken()
  const at = { step: 9, playFrom: 4 }
  const room = { name: "Ana", isReady: true, areYouReady: false, game, at }
  const more = { more: 1 }
  const sent = { kind: "room", ...room, at: { ...at, ...more }, ...more }
  expect(roomIn(sent)).toStrictEqual(room)
  const inScene = { step: 9, playFrom: null }
  expect(roomIn({ ...sent, at: inScene })?.at).toStrictEqual(inScene)
  expect(roomIn({ kind: "room", ...room, name: 5 })?.name).toBe("")
  for (const begins of [0, 1])
    expect(roomIn({ ...sent, begins })).toStrictEqual({ ...room, begins })
  expect(roomIn({ ...sent, isTrial: true })?.isTrial).toBe(true)
  for (const other of [
    ...[null, room, { kind: "room", ...room, isReady: "yes" }],
    { kind: "room", name: "Ana", isReady: true, game, at },
    ...[false, 1, null].map((isTrial) => ({
      ...{ kind: "room", ...room, isTrial },
    })),
    ...[2, -1, "1", true, null].map((begins) => ({
      ...{ kind: "room", ...room, begins },
    })),
    ...[
      ...[undefined, null, 9, {}, { step: 9 }, { playFrom: null }],
      ...[-1, 1.5, "9", NaN, 2 ** 60].map((step) => ({ step, playFrom: null })),
      ...[-1, 1.5, "4", 10].map((playFrom) => ({ step: 9, playFrom })),
    ].map((at) => ({ kind: "room", ...room, at })),
    ...[undefined, 5, "", "G1", [game], "x".repeat(100_000)].map((game) => ({
      ...{ kind: "room", ...room, game },
    })),
  ])
    expect(roomIn(other)).toBeNull()
})
