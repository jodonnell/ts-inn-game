import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isBellRung } from "@/src/session/bell"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { roomAt } from "@/src/sim/world"
import {
  beforeEarly,
  EARLY_AT,
  earlyIn,
  isSeated,
  playedUntil,
  TAKEN,
  theEarly,
} from "./earlyMorning"
import { DAY, minutesOf } from "./saturday"
import { PRESS } from "./states"

const LOBBY = roomAt(world, world.desk)
const { earlyGuest: rules } = CONFIG
/** A room that nobody has. */
const FREE = "room-3"
const FULL = ["room-1", "room-3"]

const areAllSound = (states: readonly GameState[]) => {
  for (const state of states)
    if (stateOf(state, world) !== state)
      expect.fail(`No sound state at step ${state.step}`)
}
/** With ann in front of whoever sits, and a key in her hand. */
const withKeyBeside = (state: GameState, room = FREE): GameState => {
  const seat = world.seats.find(({ id }) => id === theEarly(state).seat)!
  const [ann, ...others] = state.players
  return {
    ...state,
    players: [{ ...ann, place: seat.beside }, ...others],
    keys: { ...state.keys, [room]: { kind: "player", id: ann.id } },
  }
}

describe("a guest who comes far too early", () => {
  const states = playedUntil(beforeEarly(), isSeated)

  it("comes in from the street at 7:30, and rings at the desk", () => {
    const came = states.findIndex(earlyIn)
    expect(minutesOf(states[came])).toBeGreaterThanOrEqual(EARLY_AT)
    expect(minutesOf(states[came - 1])).toBeLessThan(EARLY_AT)
    expect(theEarly(states[came]).place).toEqual(world.wayOut)
    const rung = states.filter((state, i) =>
      isBellRung(states[Math.max(0, i - 1)], state, CONFIG),
    )
    expect(rung).toHaveLength(1)
    expect(theEarly(rung[0]).plan).toBe("wait")
  })

  it("sits down in the lobby once nobody has answered for a while", () => {
    const last = states.at(-1)!
    const { seat, plan, place, room } = theEarly(last)
    expect({ plan, room }).toEqual({ plan: "sit", room: null })
    expect(world.seats.find(({ id }) => id === seat)?.down).toEqual(place)
    expect(roomAt(world, place)).toBe(LOBBY)
    const says = states.flatMap((state) => earlyIn(state)?.says?.line ?? [])
    expect(says).toContain("dontMindMe")
  })

  it("is sound in every state, and in a save", () => {
    areAllSound(states)
    const last = states.at(-1)!
    const read = readSave(writeSave(last), { world })
    expect(read).toMatchObject({ ok: true, state: { guests: last.guests } })
  })

  it("comes once, and not without a room that is free by the evening", () => {
    const later = playedUntil(states.at(-1)!, (state) => {
      return minutesOf(state) > EARLY_AT + 30
    })
    expect(later.at(-1)!.arrivals.came).toBe(states[0].arrivals.came + 1)
    const isLate = (state: GameState) => minutesOf(state) > EARLY_AT + 5
    const full = playedUntil(beforeEarly({ others: FULL }), isLate)
    expect(full.some(earlyIn)).toBe(false)
    const [{ troubles }] = states
    const start = beforeEarly({ others: FULL, checksOut: troubles.day })
    expect(playedUntil(start, isLate).some(earlyIn)).toBe(true)
  })

  it("is one of those who come that day for a free room, and not one more", () => {
    const morning = (troubles: Partial<GameState["troubles"]>) => {
      const start = beforeEarly()
      const day = start.troubles.day
      return {
        ...start,
        troubles: { random: 1, day, ...troubles },
        arrivals: { day: day - 1, came: 0, due: [] },
      }
    }
    const dueIn = (state: GameState) => {
      const next = playedUntil(state, ({ step }) => step > state.step)
      return next.at(-1)!.arrivals.due.length
    }
    expect(dueIn(morning({ earlyAt: EARLY_AT }))).toBe(dueIn(morning({})) - 1)
  })

  it("takes a key in their seat, gets up, and settles in", () => {
    const start = withKeyBeside(states.at(-1)!)
    const isIn = (state: GameState) => earlyIn(state)?.plan === "stay"
    const all = playedUntil(start, isIn, {
      inputs: ({ step }): Inputs => (step === start.step ? { ann: PRESS } : {}),
    })
    areAllSound(all)
    const last = theEarly(all.at(-1)!)
    expect(last.room).toBe(FREE)
    expect([last.seat, last.early]).toEqual([undefined, undefined])
    expect(all.at(-1)!.keys[FREE]).toEqual({ kind: "guest", id: last.id })
    expect(reasonsOf(last, CONFIG)).not.toContain("longWait")
  })

  it("can't have a key that somebody else has a room of", () => {
    const start = withKeyBeside(states.at(-1)!, TAKEN)
    const [, next] = playedUntil(start, ({ step }) => step > start.step, {
      inputs: () => ({ ann: PRESS }),
    })
    expect(theEarly(next).room).toBeNull()
  })

  it("has waited long after three hours, and asks at the desk like others", () => {
    const isAtDesk = (state: GameState) => theEarly(state).plan === "wait"
    const all = playedUntil(states.at(-1)!, isAtDesk)
    areAllSound(all)
    const last = all.at(-1)!
    const sat = minutesOf(last) - EARLY_AT
    expect(sat).toBeGreaterThan(rules.stays)
    expect(sat).toBeLessThan(rules.stays + 30)
    const { seat, early } = theEarly(last)
    expect([seat, early]).toEqual([undefined, undefined])
    expect(reasonsOf(theEarly(last), CONFIG)).toContain("longWait")
    // And goes in the end if nobody ever comes
    const isGone = (state: GameState) => !earlyIn(state)
    expect(minutesOf(playedUntil(last, isGone).at(-1)!)).toBeLessThan(
      EARLY_AT + DAY / 2,
    )
  })

  it("must have a seat to sit in, and sit there for something", () => {
    const last = states.at(-1)!
    const withGuest = (change: object) => ({
      ...last,
      guests: last.guests.map((guest) =>
        guest.id === theEarly(last).id ? { ...guest, ...change } : guest,
      ),
    })
    expect(stateOf(withGuest({}), world)).not.toBeNull()
    for (const wrong of [
      { early: undefined },
      { seat: undefined },
      { plan: "goUp" },
      { cameLater: undefined },
    ])
      expect(stateOf(withGuest(wrong), world)).toBeNull()
  })
})
