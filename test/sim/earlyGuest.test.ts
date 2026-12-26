import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isBellRung } from "@/src/sim/bell"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { biteGuest } from "@/src/sim/bitten"
import { expectNamed } from "@/src/sim/arrivals"
import { REMARKED } from "@/src/sim/earlyGuest"
import { bagIdOf } from "@/src/sim/litter"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { keyToGive, toldTo } from "@/src/sim/talking"
import { roomAt } from "@/src/sim/world"
import { laterDay } from "@/src/sim/laterDay"
import { pieceOf } from "@/src/sim/luggage"
import {
  beforeEarly,
  EARLY_AT,
  earlyIn,
  isSeated,
  playedUntil,
  TAKEN,
  theEarly,
} from "./earlyMorning"
import { withCoffee } from "./coffeeTime"
import { DAY, minutesOf } from "./saturday"
import { guestOf, PRESS, withGuest } from "./states"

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

  it("is none of those with a story of their own who are to come later that day", () => {
    const start = beforeEarly()
    const { troubles } = start
    const expected = expectNamed(expectNamed(start, "neil"), "carla")
    expect(expected.troubles).not.toBe(troubles)
    const came = playedUntil(expected, (state) => !!earlyIn(state)).at(-1)!
    expect(theEarly(came).named).toBeUndefined()
    expect(came.troubles.named).toEqual(expected.troubles.named)
    expect(stateOf(came, world)).toBe(came)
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

  it("sits down as well once told that there is a room, whose key they can be brought", () => {
    const waits = states.find((state) => earlyIn(state)?.plan === "wait")!
    const { id } = theEarly(waits)
    const told = withGuest(waits, id, {
      ...{ answer: "given", promisedKey: waits.step },
    })
    const sits = playedUntil(told, (state) => earlyIn(state)?.plan === "sit")
    areAllSound(sits)
    // Also while somebody at the desk waits for one that they were promised
    const last = withKeyBeside(sits.at(-1)!)
    const { early: _, ...rest } = guestOf(told, id)
    void _
    const guests = [...last.guests, { ...rest, id: "promised" }]
    expect(keyToGive({ ...last, guests }, "ann", id)).toBe(FREE)
  })

  it("is sound in every state, and in a save", () => {
    areAllSound(states)
    const last = states.at(-1)!
    const read = readSave(writeSave(last), { world })
    expect(read).toMatchObject({ ok: true, state: { guests: last.guests } })
  })

  it("puts down what they have with them, as others do", () => {
    const { id } = theEarly(states.at(-1)!)
    const kindsIn = ({ luggage }: GameState) =>
      Object.entries(luggage).flatMap(([piece, { kind }]) =>
        pieceOf(piece)?.owner === id ? [kind] : [],
      )
    const came = kindsIn(states.find(earlyIn)!)
    expect(new Set(came)).toEqual(new Set(["carried"]))
    expect(kindsIn(states.at(-1)!)).toEqual(came.map(() => "floor"))
  })

  it("can be tried out, on a day on which somebody else leaves", () => {
    const event = "early-guest"
    const start = laterDay(world, { seed: 1, players: ["ann"], event })
    expect(stateOf(start, world)).toBe(start)
    const isIn = ({ guests }: GameState) =>
      guests.some(({ early, doing }) => early && doing === "sitting")
    const sits = playedUntil(start, isIn, { most: 90 }).at(-1)!
    playedUntil(sits, ({ payments }) => payments.length > 0)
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
    const morning = (due: GameState["troubles"]["due"]) => {
      const start = beforeEarly()
      const day = start.troubles.day
      return {
        ...start,
        troubles: { ...start.troubles, due },
        arrivals: { day: day - 1, came: 0, due: [] },
      }
    }
    const dueIn = (state: GameState) => {
      const next = playedUntil(state, ({ step }) => step > state.step)
      return next.at(-1)!.arrivals.due.length
    }
    const { due } = beforeEarly().troubles
    expect(dueIn(morning(due))).toBe(dueIn(morning([])) - 1)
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

  it("walks in on somebody only once they are up there, with a key off a wrong hook", () => {
    const given = withKeyBeside(states.at(-1)!)
    const start = { ...given, wrongHook: { key: FREE, hook: TAKEN } }
    const wasInWrongRoom = (state: GameState) =>
      theEarly(state).wrongRoom === true
    const all = playedUntil(start, wasInWrongRoom, {
      inputs: ({ step }): Inputs => (step === start.step ? { ann: PRESS } : {}),
    })
    areAllSound(all)
    const last = all.at(-1)!
    expect(theEarly(last).sentTo).toBe(TAKEN)
    expect(roomAt(world, theEarly(last).place)).toBe(TAKEN)
    expect(last.guests.some(({ strangerCameIn }) => strangerCameIn)).toBe(true)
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

describe("what they think of the lobby", () => {
  const START = playedUntil(beforeEarly(), isSeated).at(-1)!
  const { webs = [], boards = [] } = world.rooms[LOBBY]
  const brewed = (state: GameState) => withCoffee(state)
  const without = <T>(
    all: Readonly<Record<string, T>>,
    ids: readonly string[],
  ) =>
    Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id)))
  const seen = theEarly(START).place
  const idsOf = (all: readonly { id: string }[]) => all.map(({ id }) => id)
  /** Each thing that can be wrong, on its own, and what it costs. */
  const WRONG = {
    litter: [
      (state: GameState): GameState => ({
        ...state,
        cups: {},
        bags: { [bagIdOf(TAKEN, 5)]: { kind: "floor", ...seen } },
      }),
      "sawLitter",
    ],
    webs: [
      (state: GameState): GameState => ({
        ...state,
        webs: without(state.webs, idsOf(webs)),
      }),
      "sawCobwebs",
    ],
    boards: [
      (state: GameState): GameState => ({
        ...state,
        boards: without(state.boards, idsOf(boards)),
      }),
      "sawBrokenFloor",
    ],
    coffee: [(state: GameState) => withCoffee(state, false), "noCoffee"],
  } as const
  const KINDS = Object.keys(WRONG) as (keyof typeof WRONG)[]
  const isUp = (state: GameState) => theEarly(state).plan === "wait"
  const linesIn = (states: readonly GameState[]) => [
    ...new Set(states.flatMap((state) => earlyIn(state)?.says?.line ?? [])),
  ]
  const costsIn = (state: GameState) =>
    reasonsOf(theEarly(state), CONFIG).filter((reason) => reason !== "longWait")

  it.each(KINDS)("say what is wrong first, and mind it later: %s", (kind) => {
    const [spoil, reason] = WRONG[kind]
    const states = playedUntil(spoil(brewed(START)), isUp)
    areAllSound(states)
    const told = states.findIndex(
      (state) => earlyIn(state)?.says?.line === REMARKED[kind],
    )
    const minded = states.findIndex((state) => costsIn(state).includes(reason))
    expect(told).toBeGreaterThan(0)
    const [from, to] = [told, minded].map((i) => minutesOf(states[i]))
    expect(to - from).toBeGreaterThanOrEqual(rules.grace - 1)
    expect(costsIn(states.at(-1)!)).toEqual([reason])
    // Nobody has to hear of it again.
    expect(linesIn(states.slice(minded + 200))).not.toContain(REMARKED[kind])
  })

  it.each(KINDS)(
    "don't mind what is put right once they said so: %s",
    (kind) => {
      const [spoil] = WRONG[kind]
      const states = playedUntil(
        spoil(brewed(START)),
        (state) => earlyIn(state)?.says?.line === REMARKED[kind],
      )
      const { webs, boards, bags } = START
      const mended = brewed({ ...states.at(-1)!, webs, boards, bags })
      const after = playedUntil(mended, isUp)
      expect(costsIn(after.at(-1)!)).toEqual(["likedLobby"])
    },
  )

  it("like a lobby with nothing wrong, and say so once", () => {
    const states = playedUntil(brewed(START), isUp)
    areAllSound(states)
    expect(costsIn(states.at(-1)!)).toEqual(["likedLobby"])
    expect(CONFIG.stars.likedLobby).toBeGreaterThan(0)
    expect(linesIn(states)).toContain("notOneCobweb")
  })

  it("mind all of it in the time that they sit there", () => {
    const spoiled = KINDS.reduce(
      (state, kind) => WRONG[kind][0](state),
      brewed(START),
    )
    const last = playedUntil(spoiled, isUp).at(-1)!
    expect(costsIn(last)).toEqual(KINDS.map((kind) => WRONG[kind][1]))
  })

  it("fetch a coffee if there is some, and sit down again with it", () => {
    const states = playedUntil(brewed(START), isUp)
    const plans = states.map((state) => theEarly(state).plan)
    const poured = plans.indexOf("atMachine")
    expect(poured).toBeGreaterThan(0)
    expect(plans.indexOf("sit", poured)).toBeGreaterThan(poured)
    expect(theEarly(states[plans.indexOf("sit", poured)]).cup).toBeDefined()
  })
})

it("sits down again if the goose has bitten them, as they have no room to run to", () => {
  const start = playedUntil(beforeEarly(), isSeated).at(-1)!
  const { id, place } = theEarly(start)
  const bitten = biteGuest(world, start, id, place, CONFIG)
  const states = playedUntil(bitten, isSeated)
  areAllSound(states)
  expect(theEarly(states.at(-1)!).early).toBeDefined()
})

it("can be asked to have a seat in a full inn, before being turned away, and does so at once", () => {
  const start = beforeEarly({
    others: FULL,
    checksOut: beforeEarly().troubles.day,
  })
  const [ann] = start.players
  const place = { ...world.desk, y: world.desk.y + CONFIG.unitsPerTile }
  const near = { ...start, players: [{ ...ann, place }] }
  const choicesIn = (state: GameState) =>
    toldTo(world, state, ann.id)?.choices ?? []
  const asked = playedUntil(near, (state) => choicesIn(state).length > 0)
  expect(asked.at(-1)!.players[0].talk?.line).toBe("needsRoomEarly")
  expect(choicesIn(asked.at(-1)!)).toEqual(["haveASeat", "noRoomTonight"])
  const isAnswered = ({ players: [{ talk }] }: GameState) => !talk
  const states = playedUntil(asked.at(-1)!, isAnswered, {
    inputs: () => ({ ann: { ...NO_INPUT, choice: "haveASeat" } }),
  })
  areAllSound(states)
  const [, , next] = playedUntil(
    states.at(-1)!,
    ({ step }) => step > states.at(-1)!.step + 1,
  )
  expect(theEarly(next).plan).toBe("goSit")
})
