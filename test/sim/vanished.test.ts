import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { heardAt } from "@/src/sim/hearing"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { stayOf } from "@/src/sim/stays"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import {
  hidingPlaces,
  hidingPlacesFor,
  isSearchedFor,
  MUMBLES,
} from "@/src/sim/vanished"
import { isStuckIn } from "@/src/sim/walking"
import { findRoom, roomAt } from "@/src/sim/world"
import {
  at,
  DAY,
  fridayNight,
  minutesOf,
  NOBODY_COMES,
  until,
} from "./saturday"
import { guestOf, playerOf, PRESS } from "./states"

const { vanished: rules } = CONFIG
const DAY_OF_IT = 2
const TAXI_AT = DAY_OF_IT * DAY + 7.5 * 60
const WHO = "room-3"

/** A moment before a taxi comes, with one guest left, who checks out on that day. */
const before = (
  players: readonly string[] = ["ann"],
  random = 1,
): GameState => {
  const night = at(fridayNight(world, { players }), TAXI_AT - 1)
  const guest = night.guests.find(({ room }) => room === WHO)!
  return {
    ...{ ...night, ...NOBODY_COMES },
    guests: [
      {
        ...{ ...guest, checksOut: DAY_OF_IT },
        alarm: DAY_OF_IT * DAY + CONFIG.checkOut.from,
      },
    ],
    keys: Object.fromEntries(
      Object.entries(night.keys).map(([room, holder]) => [
        room,
        room === WHO ? holder : "rack",
      ]),
    ),
    random,
    troubles: {
      ...{ random: 1, day: DAY_OF_IT, seen: ["vanished"] },
      due: [{ id: "vanished", at: TAXI_AT }],
    },
  }
}
const theGuest = ({ guests }: GameState) => guests[0]
const hidden = (players?: readonly string[], random?: number) =>
  until(world, before(players, random), isSearchedFor, {
    latest: TAXI_AT + 5,
  }).at(-1)!
const placeWith = (id: string) =>
  hidingPlaces(world).find((it) => it.id === id)!
/** With a player beside a hiding place. */
const beside = (state: GameState, id: string, player = "ann"): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === player ? { ...each, place: placeWith(id).beside } : each,
  ),
})
const tapOf = (state: GameState, player = "ann") =>
  interactionsOf(world, state, playerOf(state, player), CONFIG).tap

describe("a guest who has vanished", () => {
  it("hides somewhere silly as their taxi comes, and is in no bed", () => {
    const state = hidden()
    const { hides, plan, doing, place } = theGuest(state)
    expect(minutesOf(state)).toBeGreaterThanOrEqual(TAXI_AT)
    expect(hides!.until).toBeGreaterThan(TAXI_AT + rules.waits - 2)
    expect(plan).toBe("out")
    expect(doing).toBeUndefined()
    expect(place).toEqual(placeWith(hides!.at).beside)
    expect(state.troubles.taxiAt).toBeUndefined()
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    expect(read).toMatchObject({ ok: true, state: { guests: state.guests } })
  })

  it("can be in each kind of place that they mumble about", () => {
    const kinds = new Set(hidingPlaces(world).map(({ kind }) => kind))
    expect([...kinds].sort()).toEqual(Object.keys(MUMBLES).sort())
  })

  it("can be in several rooms, and only where somebody can stand", () => {
    const places = hidingPlaces(world)
    for (const { beside, room } of places) {
      expect(findRoom(world, beside)).toBe(room)
      expect(isStuckIn(world, before().doors, beside, CONFIG)).toBe(false)
    }
    const found = Array.from(
      { length: 12 },
      (_, i) => theGuest(hidden(["ann"], i * 7919 + 3)).hides!.at,
    )
    expect(new Set(found).size).toBeGreaterThan(3)
  })

  it("is in no room that is closed or another guest's", () => {
    const state = before()
    const other = { ...theGuest(state), id: "other", room: "room-1" }
    const rooms = hidingPlacesFor(
      world,
      {
        ...{ ...state, closedRooms: ["room-2"] },
        guests: [...state.guests, other],
      },
      theGuest(state),
    ).map(({ room }) => room)
    expect(rooms).toContain(WHO)
    expect(rooms.filter((room) => /room-[12]/.test(room))).toEqual([])
  })

  it("may be in the luggage cart, but only where it is at home", () => {
    const start = hidden()
    const kindsWith = (cart: GameState["cart"]) =>
      hidingPlacesFor(world, { ...start, cart }, theGuest(start)).map(
        ({ kind }) => kind,
      )
    expect(kindsWith(start.cart)).toContain("cart")
    const { x, y } = world.desk
    expect(kindsWith({ kind: "floor", x, y })).not.toContain("cart")
  })

  it("has players look into the cart before anybody pushes it", () => {
    const start = hidden()
    const { hides } = theGuest(start)
    const at = hidingPlaces(world).find(({ kind }) => kind === "cart")!.id
    const elsewhere = hidingPlacesFor(world, start, theGuest(start)).find(
      ({ kind }) => kind !== "cart",
    )!
    const there = beside(
      {
        ...start,
        guests: [
          {
            ...{ ...theGuest(start), place: elsewhere.beside },
            hides: { ...hides!, at: elsewhere.id },
          },
        ],
      },
      at,
    )
    expect(tapOf(there)).toEqual({ kind: "search", at })
    const looked = tick(world, there, { ann: PRESS })
    expect(playerOf(looked).said?.choice).toBe("nobodyHere")
    expect(tapOf(looked)?.kind).toBe("takeCart")
  })

  it("doesn't vanish under the eyes of a player", () => {
    const start = before()
    const { place } = theGuest(start)
    const watched = {
      ...start,
      players: start.players.map((each) => ({
        ...each,
        place: { ...place, y: place.y + 3 * CONFIG.unitsPerTile },
      })),
    }
    let now: GameState = watched
    for (let i = 0; i < stepsIn(5, CONFIG); i += 1) now = tick(world, now, {})
    expect(isSearchedFor(now)).toBe(false)
  })

  it("mumbles about where they are, to be heard through a shut door", () => {
    const start = hidden()
    const states = until(
      world,
      start,
      (state) => theGuest(state).says !== undefined,
      { latest: TAXI_AT + 30 },
    )
    const { says, place } = theGuest(states.at(-1)!)
    const room = roomAt(world, place)
    const [door] = world.rooms[room].doors
    const outside = world.rooms[door.to.room].doors.find(
      ({ to }) => to.room === room,
    )!
    const ears = {
      x:
        outside.x +
        outside.width / 2 +
        (outside.facing === "west"
          ? -6400
          : outside.facing === "east"
            ? 6400
            : 0),
      y:
        outside.y +
        outside.height / 2 +
        (outside.facing === "south"
          ? 6400
          : outside.facing === "north"
            ? -6400
            : 0),
    }
    expect(
      heardAt(world, start.doors, ears, place, CONFIG, says!.line),
    ).toBeGreaterThan(0)
  })

  it("is found by a player who looks there, checks out and is gone", () => {
    const start = hidden()
    const { id, hides } = theGuest(start)
    const there = beside(start, hides!.at)
    expect(tapOf(there)).toEqual({ kind: "search", at: hides!.at })
    const found = tick(world, there, { ann: PRESS })
    expect(playerOf(found).said?.choice).toBe("thereYouAre")
    expect(guestOf(found, id)).toMatchObject({
      plan: "bringKey",
      says: { line: "taxiNow" },
    })
    expect(guestOf(found, id).hides).toBeUndefined()
    expect(stateOf(found, world)).toBe(found)
    const end = until(world, found, ({ guests }) => guests.length === 0, {
      latest: TAXI_AT + 12 * 60,
    }).at(-1)!
    expect(end.payments.at(-1)!.reasons).not.toContain("missedTaxi")
  })

  it("isn't in another place, which nobody looks into again", () => {
    const start = hidden(["ann", "bob"])
    const { hides } = theGuest(start)
    const wrong = hidingPlacesFor(world, start, theGuest(start)).find(
      (each) => each.id !== hides!.at,
    )!
    const next = tick(world, beside(start, wrong.id), { ann: PRESS })
    expect(playerOf(next).said?.choice).toBe("nobodyHere")
    expect(theGuest(next).hides!.searched).toEqual([wrong.id])
    expect(tapOf(next)?.kind).not.toBe("search")
    expect(tapOf(beside(next, wrong.id, "bob"), "bob")?.kind).not.toBe("search")
    expect(stateOf(next, world)).toBe(next)
  })

  it("misses the taxi if nobody finds them, minds, and leaves an hour later", () => {
    const start = hidden()
    const { until: leaves } = theGuest(start).hides!
    const missed = until(world, start, (state) => !isSearchedFor(state), {
      latest: leaves + 5,
    }).at(-1)!
    const guest = theGuest(missed)
    expect(minutesOf(missed)).toBeGreaterThanOrEqual(leaves)
    expect(guest).toMatchObject({
      missedTaxi: true,
      says: { line: "taxiGone" },
    })
    expect(stayOf(guest)?.reasons).toContain("missedTaxi")
    expect(stateOf(missed, world)).toBe(missed)
    const down = until(
      world,
      missed,
      (state) => theGuest(state).plan === "bringKey",
      { latest: leaves + 3 * 60 },
    ).at(-1)!
    expect(minutesOf(down)).toBeGreaterThan(leaves + rules.staysOn - 1)
    const end = until(world, down, ({ guests }) => guests.length === 0, {
      latest: leaves + 12 * 60,
    }).at(-1)!
    expect(end.payments.at(-1)!.reasons).toContain("missedTaxi")
  })

  it("can have a hangover, and sleeps it off there", () => {
    const start = before()
    const party = { ...theGuest(start), purpose: "party", hungover: true }
    const state = until(
      world,
      { ...start, guests: [party as Guest] },
      isSearchedFor,
      { latest: TAXI_AT + 5 },
    ).at(-1)!
    expect(theGuest(state).hungover).toBeUndefined()
    expect(stateOf(state, world)).toBe(state)
  })

  it("is nobody if nobody checks out, and it isn't tried for ever", () => {
    const start = before()
    const stays = {
      ...start,
      guests: [{ ...theGuest(start), checksOut: DAY_OF_IT + 1 }],
    }
    const states = until(
      world,
      stays,
      (state) =>
        minutesOf(state) > TAXI_AT + 1 && state.troubles.taxiAt === undefined,
      { latest: TAXI_AT + rules.atLatest + 5 },
    )
    expect(states.some(isSearchedFor)).toBe(false)
  })

  it("must hide in a place that there is", () => {
    const state = hidden()
    const guest = theGuest(state)
    for (const change of [
      { hides: { ...guest.hides!, at: "nowhere" } },
      { place: world.desk },
      { plan: "stay" as const },
    ])
      expect(
        stateOf({ ...state, guests: [{ ...guest, ...change }] }, world),
      ).toBeNull()
  })
})
