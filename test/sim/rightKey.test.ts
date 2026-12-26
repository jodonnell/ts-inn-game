import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { newcomer, newGuestId } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { ruleFor, type Claimant } from "@/src/sim/claims"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import type { GameState, Guest } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { quietInn as world } from "../quietInn"
import { BY_DESK, reservedDay, ROOMS, when } from "./reservedDay"
import { guestOf, playerOf, PRESS } from "./states"

/*
 * Who gets the key that a player brings to the desk, with several who wait there.
 */

const [GUS, PAT, KIM] = [1, 2, 3].map(newGuestId)
const [ROOM, OTHER] = ROOMS.filter((room) => room !== "room-1")
const { behind } = world.counter!
const { guestSize, playerHalfSize } = CONFIG

const NEW = newcomer(world.wayOut!, reservedDay(), CONFIG).guest
/** Somebody who waits for a room in the row at the desk, so many places from the bell. */
const waiting = (
  id: string,
  spot: number,
  change: Partial<Guest> = {},
): Guest => ({
  ...{ ...NEW, id, plan: "wait", waited: 0 },
  place: { ...world.desk, x: world.desk.x + spot * guestSize },
  ...change,
})
/** One who was told yes, in this step. */
const promised = (id: string, spot: number, step: number, change = {}) =>
  waiting(id, spot, { answer: "given", promisedKey: step, ...change })

const inHandOf = (id: string) => ({ kind: "player", id }) as const

/** The desk on a quiet day with these in front of it, and players behind it, each with a key. */
const deskWith = (
  guests: readonly Guest[],
  keys: Readonly<Record<string, string>> = { [ROOM]: "ann" },
  players: readonly string[] = ["ann"],
): GameState => {
  const day = reservedDay({ players })
  const { reservation: _, ...troubles } = day.troubles
  void _
  return {
    ...{ ...day, guests, troubles },
    arrivals: { ...day.arrivals, came: 3 },
    keys: {
      ...day.keys,
      ...Object.fromEntries(
        Object.entries(keys).map(([room, by]) => [room, inHandOf(by)]),
      ),
    },
  }
}
const standing = (state: GameState, x: number, who = "ann"): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === who ? { ...each, place: { ...BY_DESK, x } } : each,
  ),
})
const tapOf = (state: GameState, who = "ann") =>
  interactionsOf(world, state, playerOf(state, who), CONFIG).tap
const talkTo = (guest: string) => ({ kind: "talk", guest })
/** All along the desk, where somebody can stand behind it. */
const ALONG = Array.from(
  { length: 29 },
  (_, i) =>
    behind.x +
    playerHalfSize +
    Math.round((i * (behind.width - 2 * playerHalfSize)) / 28),
)
/** Between two who stand side by side, and so right before neither. */
const between = (one: Guest, other: Guest) =>
  Math.round((one.place.x + other.place.x) / 2)

describe("a key brought to the desk", () => {
  const gus = promised(GUS, 0, 10)
  const pat = waiting(PAT, 1)

  it("is for who was promised it, wherever the player stands there", () => {
    for (const [one, other] of [
      [gus, pat],
      [promised(GUS, 1, 10), waiting(PAT, 0)],
    ])
      for (const guests of [
        [one, other],
        [other, one],
      ])
        for (const x of ALONG)
          expect(tapOf(standing(deskWith(guests), x))).toEqual(talkTo(GUS))
  })

  it("is given to them by that press", () => {
    const start = standing(deskWith([gus, pat]), pat.place.x)
    expect(stateOf(start, world)).toBe(start)
    const next = tick(world, start, { ann: PRESS })
    expect(guestOf(next, GUS).room).toBe(ROOM)
    expect(guestOf(next, PAT).room).toBeNull()
    expect(stateOf(next, world)).toBe(next)
  })

  /** Ann behind the desk, before this one. */
  const before = (state: GameState, guest: Guest) =>
    standing(state, guest.place.x)
  /** Ann talks to this one until they have asked, and says this, and lets them be. */
  const told = (state: GameState, id: string, choice: ChoiceId) => {
    const isTalking = ({ players: [{ talk }] }: GameState) => talk?.guest === id
    const start = before(state, guestOf(state, id))
    const talking = when(start, isTalking, (at): Inputs =>
      at.players[0].talk ? {} : { ann: PRESS },
    )
    const asks = when(
      talking,
      (at) => toldTo(world, at, "ann")?.choices.includes(choice) === true,
    )
    const said = tick(world, asks, { ann: { ...NO_INPUT, choice } })
    return when(said, ({ players: [{ talk }] }) => !talk)
  }
  /** That state with the key of a room in Ann's hand. */
  const withKey = (state: GameState, room = ROOM): GameState => ({
    ...state,
    keys: { ...state.keys, [room]: inHandOf("ann") },
  })

  it("is for who was told first, of several who were promised one", () => {
    const [one, two, three] = [GUS, PAT, KIM].map((id, spot) =>
      waiting(id, spot, { answer: "told" }),
    )
    for (const [first, second] of [
      [three, one],
      [one, three],
    ]) {
      const desk = deskWith([one, two, three], {})
      const once = told(desk, first.id, "weHaveRoom")
      const both = withKey(told(once, second.id, "weHaveRoom"))
      expect(guestOf(both, first.id).promisedKey).toBeLessThan(
        guestOf(both, second.id).promisedKey!,
      )
      expect(tapOf(before(both, two))).toEqual(talkTo(first.id))
      expect(stateOf(both, world)).toBe(both)
      // A save keeps who that was.
      const read = readSave(writeSave(both), { world })
      expect(read).toMatchObject({ ok: true, state: { guests: both.guests } })
    }
  })

  it("is for another who was promised one, once a player stands right before them", () => {
    const later = promised(PAT, 2, 20)
    const desk = deskWith([gus, later])
    expect(tapOf(standing(desk, between(gus, later)))).toEqual(talkTo(GUS))
    expect(tapOf(before(desk, later))).toEqual(talkTo(PAT))
    // Whom nobody has said yes to can't be chosen so.
    expect(tapOf(before(deskWith([gus, pat]), pat))).toEqual(talkTo(GUS))
  })

  it("is for whom a player talks to, if they were promised one too", () => {
    const later = promised(PAT, 2, 20)
    const talk = { guest: PAT, line: "waitsForKey", since: 0 } as const
    const talking = (guests: readonly Guest[]) => {
      const desk = standing(deskWith(guests), between(gus, later))
      return {
        ...desk,
        players: desk.players.map((each) => ({ ...each, talk })),
      }
    }
    expect(tapOf(talking([gus, later]))).toEqual(talkTo(PAT))
    const asks = waiting(PAT, 2)
    expect(tapOf(talking([gus, asks]))).toEqual(talkTo(GUS))
    expect(tapOf(talking([asks]))).toEqual(talkTo(PAT))
  })

  it("is for whomever a player goes to while nobody was promised one", () => {
    const other = waiting(GUS, 0)
    const desk = deskWith([other, pat])
    for (const one of [other, pat])
      expect(tapOf(before(desk, one))).toEqual(talkTo(one.id))
  })

  it("is for who was kept waiting longest, in a save that doesn't say who was told first", () => {
    const { promisedKey: _, ...short } = promised(GUS, 0, 10, { kept: 5 })
    const { promisedKey: __, ...long } = promised(PAT, 2, 10, { kept: 90 })
    void [_, __]
    const desk = deskWith([short, long])
    expect(tapOf(standing(desk, between(short, long)))).toEqual(talkTo(PAT))
    expect(stateOf(desk, world)).toBe(desk)
  })

  it("goes to one each from two players, who press at once", () => {
    const later = promised(PAT, 1, 20)
    const start = deskWith([gus, later], { [ROOM]: "ann", [OTHER]: "bob" }, [
      ...["ann", "bob"],
    ])
    const at = between(gus, later)
    let state = standing(standing(start, at, "ann"), at, "bob")
    const inputs = { ann: PRESS, bob: PRESS }
    state = tick(world, state, inputs)
    expect(guestOf(state, GUS).room).toBe(ROOM)
    // Theirs is still in their hand, for the next one.
    if (guestOf(state, PAT).room === null) state = tick(world, state, inputs)
    expect(guestOf(state, PAT).room).toBe(OTHER)
  })

  it("isn't promised to who complains and has their own room seen to", () => {
    const complains = waiting(PAT, 1, {
      ...({ plan: "complain", room: OTHER, wrong: "bed" } as const),
      answer: "told",
    })
    const mine = { [OTHER]: { kind: "guest", id: PAT } } as const
    const desk = deskWith([gus, complains], {})
    const dirty = Object.keys(desk.fixtures).find((id) =>
      world.rooms[OTHER].fixtures.some((each) => each.id === id),
    )!
    const start: GameState = {
      ...{ ...desk, keys: { ...desk.keys, ...mine } },
      fixtures: { ...desk.fixtures, [dirty]: { done: false, work: 0 } },
    }
    const seenTo = told(start, PAT, "getItReady")
    expect(guestOf(seenTo, PAT).promisedKey).toBeUndefined()
    expect(tapOf(before(withKey(seenTo), complains))).toEqual(talkTo(GUS))
    const moves = told(start, PAT, "offerOther")
    expect(guestOf(moves, PAT).promisedKey).toBeDefined()
    expect(tapOf(before(withKey(moves), complains))).toEqual(talkTo(PAT))
    // They may still be told to wait for their own after all.
    const stays = told(moves, PAT, "getItReady")
    expect(guestOf(stays, PAT).promisedKey).toBeUndefined()
  })

  it("is promised no more once they have it, or aren't at the desk", () => {
    const desk = before(deskWith([gus]), gus)
    const next = tick(world, desk, { ann: PRESS })
    expect(guestOf(next, GUS).room).toBe(ROOM)
    expect(guestOf(next, GUS).promisedKey).toBeUndefined()
    const goes = { ...guestOf(next, GUS), promisedKey: 10 }
    expect(stateOf({ ...next, guests: [goes] }, world)).toBeNull()
  })

  describe("of a certain room", () => {
    const books = (guest: string): Partial<GameState> => ({
      bookings: {
        ...reservedDay().bookings,
        kept: { who: "planner", room: OTHER, at: 0, guest },
      },
    })
    const reservedFor = (sold: boolean): Partial<GameState> => ({
      troubles: {
        ...reservedDay().troubles,
        reservation: { room: OTHER, ...(sold && { sold }) },
      },
    })
    const cases: [string, Partial<Guest>, Partial<GameState>][] = [
      ["who booked it", { booked: "planner" }, books(KIM)],
      ["who reserved it", { reserves: OTHER }, reservedFor(false)],
      ["whom it was sold to", { bids: OTHER }, reservedFor(true)],
      [
        "who is right that it is theirs",
        { claims: { room: OTHER, proof: "letter" } },
        {},
      ],
    ]
    it.each(cases)("goes to %s, and other keys don't", (_, own, change) => {
      const first = promised(GUS, 0, 10)
      const kim = promised(KIM, 2, 20, own)
      const at = between(first, kim)
      const desk = (key: string): GameState => ({
        ...standing(deskWith([first, kim], { [key]: "ann" }), at),
        ...change,
      })
      expect(tapOf(desk(OTHER))).toEqual(talkTo(KIM))
      expect(tapOf(desk(ROOM))).toEqual(talkTo(GUS))
      // Nor do they if they were told first
      const early = { ...kim, promisedKey: 1 }
      const swapped = { ...desk(ROOM), guests: [early, first] }
      expect(tapOf(swapped)).toEqual(talkTo(GUS))
      // And with both keys on a ring each gets the right one.
      const ring = {
        ...{ ...desk(OTHER), guests: [first, kim] },
        keys: { ...desk(OTHER).keys, [ROOM]: inHandOf("ann") },
      }
      for (const guest of [first, kim]) {
        const next = tick(world, before(ring, guest), { ann: PRESS })
        expect(guestOf(next, guest.id).room).toBe(guest === kim ? OTHER : ROOM)
      }
    })

    it("goes to who booked it also before anybody has told them so", () => {
      const [gives, kim] = [waiting(GUS, 0), waiting(KIM, 2, cases[0][1])]
      const desk = (key: string): GameState => ({
        ...deskWith([gives, kim], { [key]: "ann" }),
        ...books(KIM),
      })
      const [byGus, byKim] = [gives, kim].map(
        ({ place }) => place.x + guestSize / 2,
      )
      expect(tapOf(standing(desk(OTHER), byGus))).toEqual(talkTo(KIM))
      // Whoever takes any gets the others, unless a player turns to them.
      expect(tapOf(standing(desk(ROOM), byKim))).toEqual(talkTo(GUS))
      expect(tapOf(before(desk(ROOM), kim))).toEqual(talkTo(KIM))
    })

    it("stays with a player who has another on their ring to give away", () => {
      const first = promised(GUS, 0, 10)
      const kim = waiting(KIM, 2, { claims: { room: ROOM, proof: "letter" } })
      const bids = waiting(KIM, 2, { bids: ROOM })
      const sold = { ...reservedDay().troubles.reservation!, room: ROOM }
      for (const other of [kim, bids]) {
        const desk = deskWith([first, other], { [ROOM]: "ann", [OTHER]: "ann" })
        const troubles = { ...desk.troubles }
        const start: GameState = {
          ...desk,
          troubles: {
            ...troubles,
            ...(other === bids && { reservation: { ...sold, sold: true } }),
          },
        }
        const next = tick(world, before(start, first), { ann: PRESS })
        expect(guestOf(next, GUS).room).toBe(OTHER)
      }
    })

    it("goes to neither of two who both booked it until a player chooses", () => {
      const [one, two] = [GUS, PAT].map((id, spot) =>
        waiting(id, 2 * spot, {
          claims: { room: ROOM, proof: spot ? "napkin" : "letter" },
        }),
      )
      const desk = deskWith([one, two])
      for (const each of [one, two])
        expect(tapOf(before(desk, each))).toEqual(talkTo(each.id))
      // Nobody else gets in between, who was promised some room.
      const kim = promised(KIM, 1, 10)
      const three = before(deskWith([one, kim, two]), two)
      expect(tapOf(three)).toEqual(talkTo(PAT))
    })

    it("is promised to who is told that it is theirs, and not to the other", () => {
      const [one, two] = [GUS, PAT].map((id, spot): Claimant => ({
        ...promised(id, 2 * spot, 10),
        claims: { room: ROOM, proof: "letter" },
      }))
      const { promisedKey: _, ...asks } = one
      void _
      const ruled = ruleFor([asks, two], GUS, 20)
      expect(guestOf({ guests: ruled }, GUS).promisedKey).toBe(20)
      // Who is right as well sits in for a room, which nobody has promised them.
      expect(guestOf({ guests: ruled }, PAT).claims?.sitsIn).toBe(true)
      expect(guestOf({ guests: ruled }, PAT).promisedKey).toBeUndefined()
    })
  })
})
