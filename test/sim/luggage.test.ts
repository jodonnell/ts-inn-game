import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { arrivingLuggage, pieceOf } from "@/src/sim/luggage"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isOverlapping, isOn, middleOf, roomAt } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { at, DAY, HOUR, until } from "./saturday"
import { frozenTick } from "./frozen"
import { allDone } from "./allDone"
import { dusted } from "../dusted"

const LOBBY = roomAt(world, world.desk)
const { fromDay, pieces } = CONFIG.luggage

/** The inn at noon of a day with nobody in it, and one guest about to come. */
const before = (day: number, seed = 1): GameState => {
  const game = createGame(world, { seed, players: ["ann"] })
  const noon = day * DAY + 12 * HOUR
  return {
    ...at(game, noon),
    ...{ guests: [], mud: [], ...dusted(world) },
    fixtures: allDone(game.fixtures),
    arrivals: { day, came: 0, due: [noon] },
    // No calls, and no Sally
    phone: { ...game.phone, day },
    maid: { ...game.maid, day },
  }
}
const hasCome = ({ guests }: GameState) => guests.length > 0
const planIs = (plan: Guest["plan"]) => (state: GameState) =>
  state.guests[0]?.plan === plan
const later = (day: number) => ({ latest: (day + 1) * DAY })
const piecesOf = ({ luggage }: GameState) => Object.entries(luggage)
const arrived = (seed = 1) =>
  until(world, before(fromDay, seed), hasCome, later(fromDay)).at(-1)!

describe("the luggage of a guest who comes in", () => {
  it("isn't there on the first day", () => {
    const [came] = until(world, before(0), hasCome, later(0)).slice(-1)
    expect(came.luggage).toEqual({})
  })

  it("is one to three pieces from Saturday on, big and small, in their hands", () => {
    expect(fromDay).toBe(1)
    const counts = new Set<number>()
    const kinds = new Set<string>()
    for (let seed = 0; seed < 40; seed += 1) {
      const state = arrived(seed)
      const [{ id }] = state.guests
      const all = piecesOf(state)
      counts.add(all.length)
      for (const [piece, whereabouts] of all) {
        expect(whereabouts).toEqual({ kind: "carried", by: id })
        expect(pieceOf(piece)?.owner).toBe(id)
        kinds.add(pieceOf(piece)!.kind)
      }
      expect(stateOf(state, world)).toBe(state)
    }
    expect([...counts].toSorted()).toEqual([1, 2, 3])
    expect([...kinds].toSorted()).toEqual(["holdall", "suitcase"])
    expect(pieces).toEqual({ from: 1, to: 4 })
  })

  it("changes nothing else that is drawn", () => {
    const none = { ...CONFIG, luggage: { ...CONFIG.luggage, fromDay: 9 } }
    const start = before(fromDay)
    const [one, other] = [CONFIG, none].map((config) => {
      const { luggage: _, ...rest } = tick(world, start, {}, config)
      void _
      return rest
    })
    expect(one).toEqual(other)
  })

  it("is put down in the lobby on their way to the desk, clear of each other", () => {
    for (const seed of [1, 2, 3, 4]) {
      const states = until(
        ...([world, arrived(seed), planIs("wait"), later(fromDay)] as const),
      )
      const state = states.at(-1)!
      const lying = piecesOf(state).map(([id, whereabouts]) => {
        if (whereabouts.kind !== "floor") throw new Error("Not on the floor")
        const { width, height } = CONFIG.luggage.sizes[pieceOf(id)!.kind]
        return { x: whereabouts.x, y: whereabouts.y, width, height }
      })
      expect(lying.length).toBeGreaterThan(0)
      for (const [i, piece] of lying.entries()) {
        expect(roomAt(world, middleOf(piece))).toBe(LOBBY)
        expect(isOn(middleOf(piece), world.luggage!.area)).toBe(true)
        for (const other of lying.slice(i + 1))
          expect(isOverlapping(piece, other)).toBe(false)
      }
      expect(state.guests[0].place).toEqual(world.desk)
      expect(states.every((each) => stateOf(each, world) === each)).toBe(true)
    }
  })

  it("still has a place there if there is more than fits side by side", () => {
    const state = arrived()
    const [{ id }] = state.guests
    const many = Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [
        `holdall-1-other-${i}`,
        { kind: "floor", ...world.luggage!.area } as const,
      ]),
    )
    const crowded = {
      ...{ ...state, luggage: { ...many, ...state.luggage } },
      guests: [
        { ...state.guests[0], place: world.luggage!.beside },
        ...Array.from({ length: 30 }, (_, i) => ({
          ...{ ...state.guests[0], id: `other-${i}`, plan: "wait" as const },
          place: world.desk,
        })),
      ],
    }
    const next = frozenTick(world, crowded)
    for (const [piece, whereabouts] of piecesOf(next))
      if (pieceOf(piece)!.owner === id) expect(whereabouts.kind).toBe("floor")
  })

  it("is gone with them once they are turned away, or give up", () => {
    const waiting = until(
      ...([world, arrived(), planIs("wait"), later(fromDay)] as const),
    ).at(-1)!
    const leaving = {
      ...waiting,
      guests: waiting.guests.map((guest) => ({
        ...{ ...guest, plan: "leave" as const, waited: 0 },
      })),
    }
    const [{ id }] = leaving.guests
    const next = frozenTick(world, leaving)
    expect(piecesOf(next).length).toBe(piecesOf(waiting).length)
    for (const [, whereabouts] of piecesOf(next))
      expect(whereabouts).toEqual({ kind: "carried", by: id })
    const isAlone = ({ guests }: GameState) => guests.length === 0
    const gone = until(world, next, isAlone, later(fromDay))
    expect(gone.at(-1)!.luggage).toEqual({})
    expect(gone.every((each) => stateOf(each, world) === each)).toBe(true)
  })
})

describe("what is drawn of it", () => {
  it("is the same for the same guest and seed", () => {
    expect(arrivingLuggage("guest-4", 77, CONFIG)).toEqual(
      arrivingLuggage("guest-4", 77, CONFIG),
    )
  })

  it("is told from other things by its ids", () => {
    expect(pieceOf("suitcase-2-guest-4")).toEqual({
      ...{ kind: "suitcase", number: 2, owner: "guest-4" },
    })
    for (const id of ["bag-room-1-40", "suitcase-0-guest-4", "holdall-1-"])
      expect(pieceOf(id)).toBeNull()
  })
})

describe("a state from outside", () => {
  const state = arrived()
  const [{ id }] = state.guests
  const lying = { kind: "floor", ...world.desk } as const
  const isTaken = (luggage: GameState["luggage"]) =>
    stateOf({ ...state, luggage }, world) !== null

  it("has only luggage of guests who are there, each piece once", () => {
    // Who has just come has all of it in hand.
    const held = { kind: "carried", by: id } as const
    expect(isTaken({ [`holdall-1-${id}`]: held })).toBe(true)
    expect(isTaken({ "holdall-1-guest-9": lying })).toBe(false)
    expect(isTaken({ [`holdall-${pieces.to}-${id}`]: held })).toBe(false)
    expect(
      isTaken({ [`holdall-1-${id}`]: held, [`suitcase-1-${id}`]: held }),
    ).toBe(false)
  })

  it("has it in hands that there are, one piece in those of a player", () => {
    const held = (by: string) => ({ kind: "carried", by }) as const
    expect(isTaken({ [`holdall-1-${id}`]: held("ann") })).toBe(true)
    expect(isTaken({ [`holdall-1-${id}`]: held("nobody") })).toBe(false)
    expect(
      isTaken({
        [`holdall-1-${id}`]: held("ann"),
        [`holdall-2-${id}`]: held("ann"),
      }),
    ).toBe(false)
  })
})
