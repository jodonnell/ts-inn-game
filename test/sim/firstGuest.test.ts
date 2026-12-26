import { describe, expect, it } from "vitest"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { patienceOf } from "@/src/sim/personalities"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { BY_GUEST, IN_ROOM_1, gameWith } from "../ui/inn"
import { frozenTick } from "./frozen"
import { askedAt } from "./heard"

/*
 * The one who rang the bell as the game began, out of the storm: they stay
 * whatever happens, and there is one thing to tell them.
 */

const [first] = gameWith({}).guests
const patience = patienceOf(first, CONFIG)

const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(innWorld, state, inputs)
const after = (steps: number, start: GameState) => {
  let state = start
  for (let i = 0; i < steps; i += 1) state = step(state)
  return state
}
const gameOf = (change: Partial<Guest> = {}, place = BY_GUEST) =>
  gameWith({ ann: { place } }, { guests: [{ ...first, ...change }] })
/** Once the guest has asked whoever is beside them. */
const asked = (start: GameState) => {
  const talks = step(start)
  const { line, since } = talks.players[0].talk!
  return after(askedAt(line, since) - talks.step, talks)
}
const choicesIn = (state: GameState) => toldTo(innWorld, state, "ann")?.choices

/** Somebody in every room, so that there is none for the first guest. */
const everywhere = Object.keys(innWorld.guestRooms).map((room): Guest => ({
  ...{ ...first, id: `in-${room}`, plan: "stay", room },
  place: innWorld.guestRooms[room].guestDestination,
}))

const COMPLAINS: Partial<Guest> = {
  ...{ plan: "complain", room: "room-1", wrong: "both", answer: "given" },
}

describe("the first guest", () => {
  it.each([
    ["at first", {}],
    ["once somebody walked off", { answer: "none" }],
    ["once they are angry", { unanswered: patience }],
  ] as const)(
    "can only be told that the room is to be cleaned: %s",
    (...of) => {
      expect(choicesIn(asked(gameOf(of[1])))).toEqual(["cleanFirst"])
    },
  )

  it("asks to hurry then, and waits for the key", () => {
    const start = asked(gameOf())
    const told = step(start, { ann: { ...NO_INPUT, choice: "cleanFirst" } })
    expect(told.players[0].talk?.line).toBe("coldAndTired")
    expect(told.guests[0]).toMatchObject({ plan: "wait", answer: "given" })
  })

  it("can't be put off with anything else", () => {
    const start = asked(gameOf())
    const next = step(start, { ann: { ...NO_INPUT, choice: "rightWithYou" } })
    expect(next.players[0].talk).toEqual(start.players[0].talk)
    expect(next.guests[0].answer).toBeUndefined()
  })

  it("never leaves, however long nobody comes", () => {
    const waiting = after(50, gameOf({ unanswered: patience - 1 }, IN_ROOM_1))
      .guests[0]
    expect(waiting).toMatchObject({ plan: "wait", unanswered: patience })
  })

  it.each([
    ["for a key", { answer: "given" }],
    ["to have a complaint settled", COMPLAINS],
  ] satisfies [string, Partial<Guest>][])(
    "never leaves, however long they are kept waiting %s",
    (...of) => {
      const start = gameOf({ waited: 0, ...of[1] }, IN_ROOM_1)
      const longest = stepsIn(CONFIG.keptWaitingMinutes, CONFIG)
      const [waiting] = after(longest + 1, start).guests
      expect(waiting).toMatchObject(of[1])
    },
  )

  it("can be turned away only if others have all the rooms", () => {
    const start = gameOf()
    const full = { ...start, guests: [...start.guests, ...everywhere] }
    expect(choicesIn(asked(full))).toEqual(["noRoomTonight"])
  })
})
