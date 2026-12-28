import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { isQuarrel } from "@/src/sim/quarrel"
import { createGame, type GameState } from "@/src/sim/state"
import { askedOf } from "@/src/sim/report"
import { isInStreet, type World } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { BEHIND_DESK, IN_ROOM_1 } from "../ui/inn"
import { at, QUIET_DAYS, until as untilOn } from "./saturday"
import { isSaidBy } from "@/src/sim/speech"

const { comes } = CONFIG.arrivals
/** More than two may come within a few minutes, as with one who has booked. */
const config = { ...QUIET_DAYS, pace: { ...CONFIG.pace, most: 3 } }
const until = (
  inn: World,
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs?: (state: GameState) => Inputs,
) => untilOn(inn, start, isSo, { inputs, config })

/** Friday, just before so many come in at once, with nobody else in the inn. */
const before = (count: number, place = IN_ROOM_1): GameState => {
  const game = at(createGame(world, { seed: 1, players: ["ann"] }), comes.from)
  const [ann] = game.players
  return {
    ...{ ...game, guests: [], mud: [], players: [{ ...ann, place }] },
    arrivals: {
      day: 0,
      came: 0,
      due: [0, 2, 4].slice(0, count).map((later) => comes.from + later),
    },
  }
}

const allWait = (count: number) => (state: GameState) =>
  state.guests.filter(({ plan }) => plan === "wait").length === count
const isGone = (state: GameState) =>
  state.arrivals.due.length === 0 && state.guests.length === 0

/** Who quarrels aloud in a state, and with what. */
const quarrelling = (state: GameState) =>
  state.guests.flatMap(({ id, says }) =>
    says && isQuarrel(says.line) && !isSaidBy(says, state.step, CONFIG)
      ? [{ id, line: says.line }]
      : [],
  )
const count = (state: GameState) => quarrelling(state).length

describe("newcomers who all want a room", () => {
  const states = until(world, before(3), isGone)
  const there = states.filter(allWait(3))

  it("all shout at once at the desk, with nobody there to serve them", () => {
    expect(there.some((state) => count(state) === 3)).toBe(true)
    // Each stops only for breath.
    const loud = there.filter((state) => count(state) >= 2)
    expect(loud.length).toBeGreaterThan(0.9 * there.length)
  })

  it("begin as soon as two are in the inn, and not in the street", () => {
    const first = states.find((state) => count(state) > 0)!
    expect(first.guests.some(({ plan }) => plan === "comeIn")).toBe(true)
    for (const { guests } of states)
      for (const { says, place } of guests)
        if (says && isQuarrel(says.line) && says.since === first.step)
          expect(isInStreet(world, place)).toBe(false)
  })

  it("never shout the same as another at the same time, and have more than one thing to say", () => {
    for (const state of states) {
      const lines = quarrelling(state).map(({ line }) => line)
      expect(new Set(lines).size).toBe(lines.length)
    }
    for (const { id } of there[0].guests) {
      const lines = there.flatMap((state) =>
        quarrelling(state).flatMap((each) => (each.id === id ? each.line : [])),
      )
      expect(new Set(lines).size).toBeGreaterThan(2)
    }
  })

  it("only say how wet they are if it rains", () => {
    const saysSo = (all: readonly GameState[]) =>
      all.some((state) =>
        quarrelling(state).some(({ line }) => line === "isWettest"),
      )
    const dry = there[0].guests.map(({ says: _, ...guest }) => {
      void _
      return { ...guest, wet: false }
    })
    expect(saysSo(there)).toBe(true)
    expect(saysSo(until(world, { ...there[0], guests: dry }, isGone))).toBe(
      false,
    )
  })

  it("are heard behind a shut door", () => {
    for (const { line } of there.flatMap(quarrelling))
      expect(DIALOGUE[line].isShouted).toBe(true)
  })

  it("are as a saved game can have them", () => {
    const state = there.find((each) => count(each) === 3)!
    expect(stateOf(state, world, config)).toBe(state)
  })

  it("have nobody to quarrel with once the others are gone, or if they come alone", () => {
    const last = states.filter(
      ({ arrivals, guests }) =>
        arrivals.due.length === 0 &&
        guests.filter(({ plan }) => plan === "wait").length === 1 &&
        guests.length === 1,
    )
    for (const { guests, step } of last)
      for (const { says } of guests)
        if (says && isQuarrel(says.line)) expect(says.since).toBeLessThan(step)
    expect(until(world, before(1), isGone).every((each) => !count(each))).toBe(
      true,
    )
  })
})

describe("with a player at the desk", () => {
  const start = before(3, BEHIND_DESK)
  /** Answers the first who asks, with the first room there is to offer. */
  const inputs = (state: GameState): Inputs => {
    const choice = askedOf(world, state, "ann")?.choices[0] ?? null
    return { ann: { ...NO_INPUT, choice } }
  }

  it("goes on over the one who talks to them, who does that alone", () => {
    const talks = until(world, start, allWait(3)).at(-1)!
    const { talk } = talks.players[0]
    expect(talk).toBeDefined()
    const states = until(
      world,
      talks,
      (state) => state.step > talks.step + 3 * CONFIG.stepsPerSecond,
    )
    expect(states.some((state) => count(state) === 2)).toBe(true)
    for (const state of states)
      expect(quarrelling(state).map(({ id }) => id)).not.toContain(talk!.guest)
  })

  it("is over for who has been promised a room", () => {
    const states = until(
      world,
      start,
      ({ guests }) => guests.some(({ answer }) => answer === "given"),
      inputs,
    )
    const answered = states.at(-1)!
    const { id } = answered.guests.find(({ answer }) => answer === "given")!
    const after = until(
      world,
      answered,
      ({ step }) => step > answered.step + 10 * CONFIG.stepsPerSecond,
    )
    for (const state of after)
      expect(quarrelling(state).map((each) => each.id)).not.toContain(id)
  })
})
