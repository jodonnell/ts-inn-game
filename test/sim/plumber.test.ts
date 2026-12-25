import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { keyToGive, toldTo } from "@/src/sim/talking"
import type { Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR } from "./saturday"

const COMES = 2 * DAY + CONFIG.troubles.plumber.comes.from
const { behind } = world.counter!
const DESK: Place = {
  x: world.desk.x,
  y: behind.y + behind.height - CONFIG.playerHalfSize - 1,
}

/** A quiet inn, all of whose guests are out for hours, right before he comes. */
const before = (place: Place = DESK): GameState => {
  const night = at(fridayNight(world), COMES - 1)
  const guests = night.guests.map(({ doing: _, abed: __, ...guest }) => {
    void [_, __]
    return {
      ...{ ...guest, checksOut: 5, alarm: 5 * DAY, plan: "out" as const },
      ...{ place: world.wayOut!, busyUntil: COMES + 9 * HOUR, decided: 2 },
      tired: { ...guest.tired, level: 0, at: COMES - 1, isFalling: false },
    }
  })
  return {
    ...{ ...night, guests, players: [{ id: "ann", place }] },
    maid: { random: 1, day: 2 },
    phone: { ...night.phone, day: 2, calls: [] },
    troubles: { random: 1, day: 2, plumberAt: COMES },
  }
}
const plumberIn = ({ guests }: Pick<GameState, "guests">) =>
  guests.find(({ plumber }) => plumber)

type Until = (state: GameState) => boolean
/** The first state in which it is so, with every state on the way fit to be saved. */
const play = (from: GameState, isSo: Until, choose?: ChoiceId) => {
  let state = from
  for (let i = 0; !isSo(state); i += 1) {
    if (i > 12_000) throw new Error("It never came to that")
    const told = toldTo(world, state, "ann")
    const isThere = choose !== undefined && told?.choices.includes(choose)
    const input = isThere ? { ...NO_INPUT, choice: choose } : NO_INPUT
    state = frozenTick(world, state, { ann: input })
    if (i % 20 === 0) expect(stateOf(state, world)).toBe(state)
  }
  expect(stateOf(state, world)).toBe(state)
  return state
}
const lineIn = ({ players }: GameState) => players[0].talk?.line
const isAsking: Until = (state) =>
  (toldTo(world, state, "ann")?.choices.length ?? 0) > 0

/** He stands at the desk, and is one of these. */
const comeAs = (plumber: { isReal: boolean; knows: string }) => {
  const there = play(before(), (state) => plumberIn(state)?.plan === "wait")
  const guests = there.guests.map((guest) =>
    guest.plumber ? { ...guest, plumber } : guest,
  )
  return { ...there, guests } as GameState
}

const QUESTIONS = {
  askWhoCalled: ["plumberSaysWho", "plumberFumblesWho"],
  askForTools: ["plumberSaysTools", "plumberFumblesTools"],
  askWhatsWrong: ["plumberSaysFault", "plumberFumblesFault"],
} as const
const ASKS = Object.keys(QUESTIONS) as (keyof typeof QUESTIONS)[]

describe("a plumber whom nobody has called", () => {
  it("comes in once on the day it is drawn for, and speaks up at the desk", () => {
    const asked = play(before(), isAsking)
    expect(lineIn(asked)).toBe("plumberOffers")
    expect(toldTo(world, asked, "ann")!.choices).toEqual([
      ...ASKS,
      ...["letHimWork", "sendHimOff"],
    ])
  })

  it("must be to come on the day it is drawn for, and not with a mouse", () => {
    const state = before()
    expect(stateOf(state, world)).toBe(state)
    for (const wrong of [{ plumberAt: COMES + DAY }, { mouseAt: COMES }]) {
      const troubles = { ...state.troubles, ...wrong }
      expect(stateOf({ ...state, troubles }, world)).toBeNull()
    }
  })

  it("has a good answer to one question only, if he is a fake", () => {
    for (const knows of ASKS)
      for (const ask of ASKS) {
        const [good, fumbled] = QUESTIONS[ask]
        const lines: readonly unknown[] = [good, fumbled]
        const said = play(
          comeAs({ isReal: false, knows }),
          (state) => lines.includes(lineIn(state)),
          ask,
        )
        expect(lineIn(said)).toBe(ask === knows ? good : fumbled)
        // And more can be asked.
        expect(isAsking(play(said, isAsking))).toBe(true)
      }
  })

  it("has a good answer to them all, if he is real", () => {
    for (const ask of ASKS) {
      const [good, fumbled] = QUESTIONS[ask]
      const lines: readonly unknown[] = [good, fumbled]
      const real = comeAs({ isReal: true, knows: ASKS[0] })
      const said = play(real, (state) => lines.includes(lineIn(state)), ask)
      expect(lineIn(said)).toBe(good)
    }
  })

  it("leaves if he is sent off, and nobody wants for anything", () => {
    const start = comeAs({ isReal: false, knows: ASKS[0] })
    const gone = play(start, (state) => !plumberIn(state), "sendHimOff")
    expect(gone.guests.some(({ wants }) => wants)).toBe(false)
  })

  it("is given no room", () => {
    const state = comeAs({ isReal: false, knows: ASKS[0] })
    const [room] = Object.keys(state.keys)
    const keys = { ...state.keys, [room]: { kind: "player", id: "ann" } }
    const guests = state.guests.filter(({ plumber }) => plumber)
    const holding = { ...state, guests, keys } as GameState
    expect(keyToGive(holding, "ann", guests[0].id)).toBeNull()
  })
})
