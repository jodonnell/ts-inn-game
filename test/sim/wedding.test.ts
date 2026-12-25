import { describe, expect, it } from "vitest"
import { swapPlayers } from "@/src/save/swap"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { seatWith } from "@/src/sim/seats"
import { tick } from "@/src/sim/tick"
import { asSeen } from "@/src/sim/uproar"
import { isStuck } from "@/src/sim/walking"
import { allDone } from "./allDone"
import { EAGER, morning, untilSo } from "./downstairs"
import { PRESS } from "./states"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { partyAt, ringOf, weddingNeeds } from "@/src/sim/weddingParty"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight } from "./saturday"
import {
  ASKS_AT,
  beforeAsking,
  HOUR_AT,
  playedTo,
  WEDDING_DAY,
} from "./weddingDay"

const { wedding: rules, troubles } = CONFIG
const LOBBY = roomAt(world, world.desk)

/** All that the lobby has to be ready with, but for who is to be seated. */
const madeReady = (state: GameState): GameState => ({
  ...{ ...state, mud: [], fire: { fed: HOUR_AT - 60, work: 0 } },
  fixtures: allDone(state.fixtures),
})
/** Every guest of the wedding in a seat, since they came. */
const seated = (state: GameState): GameState => ({
  ...state,
  wedding: {
    ...state.wedding!,
    seats: state.wedding!.seats.map((_, i) => ({
      seat: world.seats[i].id,
      since: state.step,
    })),
  },
})
const inTile = (from: Place, x: number, y: number): Place => ({
  x: from.x + x * CONFIG.unitsPerTile,
  y: from.y + y * CONFIG.unitsPerTile,
})
/** With the players at these places. */
const standing = (
  state: GameState,
  ...places: readonly Place[]
): GameState => ({
  ...state,
  players: state.players.map((each, i) => ({ ...each, place: places[i] })),
})
const press = (state: GameState, ...ids: readonly string[]) =>
  tick(world, state, Object.fromEntries(ids.map((id) => [id, PRESS])))
const there = (state: GameState) => partyAt(world, state, CONFIG)

/** Once whoever asked has paid and gone again. */
const booked = playedTo(beforeAsking(), ASKS_AT + 60)
/** Once all have come in, a quarter of an hour before the wedding. */
const gathered = playedTo(at(booked, HOUR_AT - rules.arrives - 1), HOUR_AT - 15)
const asTwo = {
  ...gathered,
  players: ["ann", "bob"].map((id) => ({ ...gathered.players[0], id })),
}

describe("a wedding that is asked for", () => {
  it("is drawn for some days without other trouble, and in the morning", () => {
    const days = [1, 2, 3, 4].flatMap((seed) => {
      let state = createGame(world, { seed, players: ["ann"] })
      return Array.from({ length: 60 }, (_, i): GameState => {
        const day = troubles.fromDay + i
        const morning = at(state, day * DAY + CONFIG.newDay + 1)
        state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
        return state
      })
    })
    const all = days.filter((state) => state.troubles.weddingAt !== undefined)
    const share = (100 * all.length) / days.length
    expect(share).toBeGreaterThan(troubles.wedding.percent * 0.5)
    expect(share).toBeLessThan(troubles.wedding.percent * 1.5)
    for (const { troubles: drawn } of all) {
      expect(drawn.rain).toBeUndefined()
      expect(drawn.mouseAt).toBeUndefined()
      const asks = drawn.weddingAt! - drawn.day * DAY
      expect(asks).toBeGreaterThanOrEqual(troubles.wedding.asks.from)
      expect(asks).toBeLessThan(troubles.wedding.asks.to)
    }
  })

  it("is paid for up front, by somebody who comes to the desk and goes again", () => {
    const start = beforeAsking()
    expect(start.wedding).toBeUndefined()
    expect(partyAt(world, start, CONFIG)).toEqual([])
    const asking = playedTo(start, ASKS_AT + 1)
    expect(asking.wedding?.hour).toBe(HOUR_AT)
    expect(moneyOf(asking)).toBe(moneyOf(start))
    expect(partyAt(world, asking, CONFIG)).toHaveLength(1)
    expect(moneyOf(booked)).toBe(moneyOf(start) + rules.fee)
    expect(partyAt(world, booked, CONFIG)).toEqual([])
    expect(booked.wedding).toBeDefined()
  })

  it("speaks in the lobby, and leaves the front door shut", () => {
    let spoke = false
    playedTo(beforeAsking(), ASKS_AT + 60, (state) => {
      const [asks] = partyAt(world, state, CONFIG)
      if (asks?.says) {
        spoke = true
        expect(roomAt(world, asks.place)).toBe(LOBBY)
      }
      return {}
    })
    expect(spoke).toBe(true)
    expect(Object.values(booked.doors)).not.toContain(true)
  })

  it("is kept by a save, and must be of its day", () => {
    expect(stateOf(booked, world)).toBe(booked)
    const read = readSave(writeSave(booked), { world })
    expect(read).toMatchObject({
      ok: true,
      state: { wedding: booked.wedding, fees: rules.fee },
    })
    const wedding = booked.wedding!
    for (const wrong of [
      { wedding: { ...wedding, hour: HOUR_AT + 1 } },
      { wedding: { ...wedding, booked: booked.step + 1 } },
      { wedding: { ...wedding, seats: [] } },
      { fees: -1 },
      { troubles: { ...booked.troubles, weddingAt: ASKS_AT + DAY } },
      { troubles: { ...booked.troubles, mouseAt: ASKS_AT } },
    ])
      expect(stateOf({ ...booked, ...wrong }, world)).toBeNull()
  })

  it("is never on the first day", () => {
    expect(WEDDING_DAY).toBeGreaterThan(1)
  })
})

describe("the guests of a wedding", () => {
  const count = rules.guests + 3

  it("come in before it, bring mud, and wait in the lobby to be seated", () => {
    expect(there(at(booked, HOUR_AT - rules.arrives - 1))).toEqual([])
    const party = there(gathered)
    expect(party).toHaveLength(count)
    expect(new Set(party.map(({ id }) => id)).size).toBe(count)
    for (const { place } of party) {
      expect(roomAt(world, place)).toBe(LOBBY)
      expect(isStuck(place, world.rooms[LOBBY], CONFIG)).toBe(false)
    }
    expect(gathered.mud).toHaveLength(rules.mud)
    for (const mud of gathered.mud)
      expect(roomAt(world, middleOf(mud))).toBe(LOBBY)
    expect(stateOf(gathered, world)).toBe(gathered)
  })

  it("are shown to a seat each by whoever presses beside them", () => {
    const [guest] = there(gathered).slice(-1)
    const beside = standing(gathered, inTile(guest.place, 0, 0.6))
    const { tap } = interactionsOf(world, beside, beside.players[0], CONFIG)
    expect(tap?.kind).toBe("showToSeat")
    const shown = press(beside, "ann")
    const seat = shown.wedding!.seats.at(-1)!
    expect(seat.since).toBe(shown.step)
    const sits = there(playedTo(shown, HOUR_AT - 1)).at(-1)!
    expect(sits).toMatchObject({ doing: "sitting", seat: seat.seat })
    expect(sits.place).toEqual(seatWith(world, seat.seat)!.down)
  })

  it("never get the seat of anybody else, also if two players show them", () => {
    const [one, other] = there(gathered).slice(-2)
    const both = press(
      standing(asTwo, inTile(one.place, 0, 0.6), inTile(other.place, 0, 0.6)),
      ...["ann", "bob"],
    )
    const [first, second] = both.wedding!.seats.slice(-2)
    expect(first!.seat).not.toBe(second!.seat)
    const same = press(
      standing(asTwo, inTile(one.place, 0, 0.6), inTile(one.place, 0, 0.6)),
      ...["ann", "bob"],
    )
    expect(same.wedding!.seats.filter(Boolean)).toHaveLength(1)
    const guests = world.seats.map((seat, i) => ({
      ...{ ...fridayNight(world).guests[0], id: `${i}`, seat: seat.id },
    }))
    const full = standing({ ...gathered, guests }, inTile(one.place, 0, 0.6))
    const { tap } = interactionsOf(world, full, full.players[0], CONFIG)
    expect(tap?.kind).not.toBe("showToSeat")
  })

  it("have the seats kept free for them by the guests of the inn", () => {
    const { hour, keepsFree } = rules
    const start = morning({ minutes: hour - keepsFree + 1 })
    const goesDown = (state: GameState) =>
      untilSo(state, ({ guests }) => guests[0].seat !== undefined, EAGER, 60)
    expect(goesDown(start).length).toBeGreaterThan(1)
    const seats = booked.wedding!.seats
    const wedding = { booked: 0, hour, seats }
    expect(() => goesDown({ ...start, wedding })).toThrow("never came")
    const early = { ...start, wedding: { ...wedding, hour: hour + 300 } }
    expect(goesDown(early).length).toBeGreaterThan(1)
  })

  it("say what is missing for as long as it is", () => {
    const said = (start: GameState) => {
      const lines = new Set<string>()
      playedTo(start, HOUR_AT - 1, (state) => {
        for (const { says } of there(state)) if (says) lines.add(says.line)
        return {}
      })
      return [...lines].sort()
    }
    expect(said(gathered)).toEqual(
      [...["weddingCoffee", "weddingFire", "weddingMud", "weddingSeat"]].filter(
        (line) => line !== "weddingCoffee" || needsOf(gathered).coffee,
      ),
    )
    expect(said(seated(madeReady(gathered)))).toEqual([])
  })
})

const needsOf = (state: GameState) => weddingNeeds(world, state, CONFIG)

describe("whether the lobby is ready for a wedding", () => {
  const ready = seated(madeReady(gathered))
  const cups = { "cup-1": { kind: "floor", ...world.desk } } as const
  const machine = world.coffee!.machine
  const empty = { ...ready.fixtures, [machine]: { done: false, work: 0 } }

  it("takes a clean floor, a good fire, coffee, and everybody seated", () => {
    const all = { floor: false, fire: false, coffee: false, seats: false }
    expect(needsOf(ready)).toEqual(all)
    expect(needsOf({ ...ready, mud: gathered.mud }).floor).toBe(true)
    expect(needsOf({ ...ready, cups }).floor).toBe(true)
    expect(needsOf({ ...ready, fire: { fed: 0, work: 0 } }).fire).toBe(true)
    expect(needsOf({ ...ready, fixtures: empty }).coffee).toBe(true)
    expect(needsOf({ ...ready, wedding: gathered.wedding }).seats).toBe(true)
  })

  it.each([
    ["mud", { mud: gathered.mud }],
    ["a low fire", { fire: { fed: 0, work: 0 } }],
    ["no coffee", { fixtures: empty }],
    ["nobody seated", { wedding: gathered.wedding }],
  ] as const)("with %s they take their money back, and all go", (_, wrong) => {
    const late = playedTo({ ...ready, ...wrong }, HOUR_AT + 1)
    expect(late.wedding!.over?.how).toBe("notReady")
    expect(late.fees).toBe(0)
    expect(stateOf(late, world)).toBe(late)
    const gone = playedTo(late, HOUR_AT + 90)
    expect(gone.wedding).toBeUndefined()
    expect(Object.values(gone.doors)).not.toContain(true)
  })

  it("has it begin if there is all of that", () => {
    const begun = playedTo(ready, HOUR_AT + 1)
    expect(begun.wedding!.over).toBeUndefined()
    expect(begun.fees).toBe(rules.fee)
  })
})

describe("the ring of a wedding", () => {
  const ready = seated(madeReady(asTwo))
  const fallen = playedTo(ready, HOUR_AT + rules.ringFalls + 1)
  const ring = (state: GameState) => ringOf(world, state, CONFIG)
  const altar = there(fallen)[0].place
  const far = world.playerStarts[0]
  const taken = press(standing(fallen, ring(fallen)!.place, far), "ann")
  const given = press(standing(taken, inTile(altar, 0, 0.6), far), "ann")

  it("is lost in the ceremony, and lies in the lobby where one can get at it", () => {
    expect(ring(playedTo(ready, HOUR_AT + 1))).toBeNull()
    const { place, by } = ring(fallen)!
    expect(by).toBeUndefined()
    expect(roomAt(world, place)).toBe(LOBBY)
    expect(isStuck(place, world.rooms[LOBBY], CONFIG)).toBe(false)
    const off = Math.hypot(place.x - altar.x, place.y - altar.y)
    expect(off).toBeGreaterThan(2 * CONFIG.unitsPerTile)
    expect(there(fallen).map(({ says }) => says?.line)).toContain("weddingRing")
  })

  it("is picked up by one player, and nobody else can give it back", () => {
    expect(ring(taken)!.by).toBe("ann")
    expect(stateOf(taken, world)).toBe(taken)
    const both = standing(fallen, ring(fallen)!.place, ring(fallen)!.place)
    expect(ring(press(both, "ann", "bob"))!.by).toBe("ann")
    const bobs = standing(taken, far, inTile(altar, 0, 0.6))
    expect(press(bobs, "bob").wedding!.over).toBeUndefined()
    const wedding = { ...taken.wedding!, ringBy: "eve" }
    expect(stateOf({ ...taken, wedding }, world)).toBeNull()
  })

  it("has them marry once it is back, and leave a tip", () => {
    expect(given.wedding!.over?.how).toBe("wed")
    expect(given.fees).toBe(rules.fee + rules.tip)
    expect(ring(given)).toBeNull()
    expect(stateOf(given, world)).toBe(given)
    const gone = playedTo(given, HOUR_AT + 180)
    expect(gone.wedding).toBeUndefined()
    expect(gone.fees).toBe(rules.fee + rules.tip)
  })

  it("ruins the wedding if nobody brings it, also with it in a pocket", () => {
    for (const start of [fallen, standing(taken, far, far)]) {
      const late = playedTo(start, HOUR_AT + rules.ruinedAfter + 1)
      expect(late.wedding!.over?.how).toBe("ruined")
      expect(late.fees).toBe(0)
      expect(ring(late)).toBeNull()
      expect(playedTo(late, HOUR_AT + 240).wedding).toBeUndefined()
    }
  })

  it("lies there again if whoever has it drops out", () => {
    const left = tick(world, taken, { ann: { ...NO_INPUT, away: "briefly" } })
    expect(ring(left)!.by).toBeUndefined()
    expect(ring(left)!.place).toEqual(ring(fallen)!.place)
  })

  it("is with the same player once the two have changed places", () => {
    expect(swapPlayers(taken).wedding!.ringBy).toBe("bob")
    expect(swapPlayers(fallen).wedding!.ringBy).toBeUndefined()
  })
})

describe("a wedding as it is seen and heard", () => {
  it("has all of them among the guests, for as long as they are there", () => {
    const { guests } = asSeen(world, gathered, CONFIG)
    expect(guests).toEqual([...gathered.guests, ...there(gathered)])
    expect(asSeen(world, gathered, CONFIG).guests).toBe(guests)
    expect(asSeen(world, booked, CONFIG)).toBe(booked)
    expect(gathered.guests).toEqual([])
  })
})
