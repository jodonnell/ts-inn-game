import { describe, expect, it } from "vitest"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { AIR, withAir } from "@/src/game/sim/air"
import { burnsInADay, TANK } from "@/src/game/sim/generator"
import { isAtIt, isAtWork, withRoomFor } from "@/src/game/sim/residents"
import { cutPower } from "@/src/sim/power"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { choreIn, keyLeadsTo } from "@/src/game/sim/wingRooms"
import { doorTowards } from "@/src/sim/doors"
import { isFullyClean } from "@/src/sim/faults"
import { isReadyToGive } from "@/src/sim/freeRooms"
import { withFilth } from "@/src/sim/reopening"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { findRoom, middleOf, placeOf, roomAt, suiteOf } from "@/src/sim/world"
import {
  after,
  atTime,
  begun,
  emptied,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* The rooms of the wing for those who live here: given as they were found, and kept by whoever has one. */

const PLAYERS = ["ann", "bob"]
const WHO = "armorer"
const HOUR = 60
const { guestRooms, hallway } = innWorld.wings!["east-wing"]
/** The armorer lives here, has told all that he knows, and has no room yet. */
const open = withTown(
  WING_TRIALS["town-wing-open"](innWorld, {
    ...{ seed: 5, players: PLAYERS },
  }),
  { heard: ["armorer", "baker", "villa"] },
)
const inn = worldOf(innWorld, open)
const [room] = guestRooms
/** One of its rooms as filthy as they all are at first. */
const found: WholeState = withFilth(
  ...([inn, open, room, config.repair, config] as const),
)
const withKey = (state: WholeState, which: string): WholeState => ({
  ...state,
  keys: { ...state.keys, [which]: { kind: "player", id: "ann" } },
})
const placeOfWho = (state: WholeState) => state.town!.residents[WHO]!.place
const beside = (state: WholeState) => withAt(state, placeOfWho(state), "ann")
const actIn = (state: WholeState) => actOf(inn, state, state.players[0], config)
const mudIn = (state: WholeState) =>
  state.mud.filter(
    (patch) => suiteOf(inn, roomAt(inn, middleOf(patch))) === room,
  )
const isInOrder = (state: WholeState) =>
  isFullyClean(inn, state, room) && mudIn(state).length === 0

describe("a room of the wing that nobody has made up", () => {
  it("can be given to who lives here, and to no guest", () => {
    expect(isReadyToGive(inn, found, room)).toBe(false)
    const has = beside(withKey(found, room))
    expect(actIn(has)).toEqual({ kind: "giveRoom", who: WHO, room, can: true })
    const given = after(has, 1, { ann: pressing })
    expect(given.livedIn).toEqual({ [room]: WHO })
    expect(stateOf(given, innWorld)).toBe(given)
  })

  it("isn't given while it is boarded up", () => {
    const shut = guestRooms.find((each) => found.closedRooms.includes(each))!
    expect(actIn(beside(withKey(found, shut)))).toMatchObject({ can: false })
  })

  it("is one of the wing: the others are to be made up first", () => {
    const old = "room-2"
    const empty = emptied(open, old)
    expect(isReadyToGive(inn, empty, old)).toBe(true)
    const filthy: WholeState = withFilth(
      ...([inn, empty, old, config.repair, config] as const),
    )
    expect(actIn(beside(withKey(filthy, old)))).toMatchObject({ can: false })
  })
})

describe("who lives in a room of the wing", () => {
  const moved = after(beside(withKey(found, room)), 1, { ann: pressing })
  /** Everybody goes elsewhere, for nobody to help. */
  const alone: WholeState = {
    ...withTown(moved, { talks: {} }),
    players: moved.players.map((each) => ({
      ...each,
      place: placeOf(inn.rooms, { room: hallway, marker: "way-out" }),
    })),
  }

  it("puts it in order, one thing after another, where that is", () => {
    expect(isInOrder(alone)).toBe(false)
    const bed = inn.rooms[room].fixtures.find(({ type }) => type === "bed")!
    let now = alone
    const spots = new Set<string>()
    for (let i = 0; i < 12000 && !isInOrder(now); i += 1) {
      const next = after(now, 1)
      if (next.litter !== now.litter || next.mud !== now.mud) {
        const { x, y } = placeOfWho(next)
        spots.add([x, y].join())
      }
      if (!now.fixtures[bed.id].done && next.fixtures[bed.id].done)
        expect(findRoom(inn, placeOfWho(next))).toBe(room)
      now = next
    }
    expect(isInOrder(now)).toBe(true)
    expect(spots.size).toBeGreaterThan(1)
    expect(stateOf(now, innWorld)).toBe(now)
    // Before they go to bed on the same day
    expect(now.step - alone.step).toBeLessThan(6 * HOUR * 20)
  })

  it("does nothing of it asleep, nor while they lack something", () => {
    const night = after(atTime(alone, 23.5 * HOUR), 600)
    expect(mudIn(night)).toEqual(mudIn(alone))
    const { residents } = alone.town!
    const hungry = withTown(alone, {
      residents: { [WHO]: { ...residents[WHO]!, hungry: true } },
    })
    expect(mudIn(after(hungry, 1500))).toEqual(mudIn(alone))
  })

  it("hangs up clean towels for those that somebody has taken off, if there are any", () => {
    const [{ id }] = inn.rooms[room].litter.filter(
      ({ kind }) => kind === "towels",
    )
    const bare: WholeState = {
      ...{ ...alone, ...pickFrom(open) },
      litter: { ...open.litter, [id]: { kind: "inWash" } },
      laundry: { ...alone.laundry, towels: 1 },
    }
    const hung = until(bare, (state) => isFullyClean(inn, state, room))
    expect(hung.laundry.towels).toBe(0)
    expect(stateOf(hung, innWorld)).toBe(hung)
    const none = { ...bare, laundry: { ...bare.laundry, towels: 0 } }
    expect(choreIn(inn, none, room, config)).toBeUndefined()
  })

  it("does their work first where that is elsewhere, and the room after it", () => {
    const { [WHO]: one } = alone.town!.residents
    const cook: WholeState = {
      ...withTown(alone, { residents: { baker: one } }),
      ...{ kitchen: { opensOn: 0 }, livedIn: { [room]: "baker" } },
    }
    const baking = after(atTime(cook, 13 * HOUR), 1500)
    expect(isAtWork(inn, baking, "baker", config)).toBe(true)
    expect(isInOrder(baking)).toBe(false)
    const rests = until(
      ...([atTime(baking, 16 * HOUR + 1), isInOrder, {}, 12000] as const),
    )
    expect(rests.town!.residents.baker).toBeDefined()
  })

  it("goes to work once it is done", () => {
    const tidy: WholeState = { ...alone, ...pickFrom(open) }
    const atWork = until(
      tidy,
      (state) => findRoom(inn, placeOfWho(state)) === room,
    )
    expect(isInOrder(atWork)).toBe(true)
  })
})

/** What says whether rooms are in order. */
const pickFrom = ({ fixtures, litter, mud, bins }: WholeState) => ({
  ...{ fixtures, litter, mud, bins },
})

describe("the key of a room of the wing in somebody's pocket", () => {
  const has = withKey(found, room)
  const from = (state: WholeState, marker: Parameters<typeof placeOf>[1]) =>
    keyLeadsTo(
      ...([inn, withAt(state, placeOf(inn.rooms, marker), "ann")] as const),
      ...(["ann", config] as const),
    )
  const lobby = findRoom(inn, placeOfWho(found))!
  const inHallway = { room: hallway, marker: "way-out" }

  it("leads to who lives here and has no room yet", () => {
    expect(from(has, inHallway)).toEqual({
      goals: [],
      door: doorTowards(inn, hallway, [lobby]),
    })
    expect(keyLeadsTo(inn, beside(has), "ann", config)?.goals).toEqual([
      { kind: "guest", id: WHO },
    ])
  })

  it("leads nowhere without one, for somebody else, or once all have rooms", () => {
    expect(from(found, inHallway)).toBeUndefined()
    expect(keyLeadsTo(inn, has, "bob", config)).toBeUndefined()
    const lives: WholeState = { ...has, livedIn: { [guestRooms[1]]: WHO } }
    expect(from(lives, inHallway)).toBeUndefined()
    const inBed = {
      ...has,
      players: has.players.map((one) => ({ ...one, inBed: "bed" }) as never),
    }
    expect(from(inBed, inHallway)).toBeUndefined()
    const old = Object.keys(innWorld.guestRooms)[0]
    expect(from(withKey(found, old), inHallway)).toBeUndefined()
  })
})

describe("the power and the air of the inn", () => {
  const boarded: WholeState = {
    ...begun(PLAYERS, 5, false),
    ...{ guests: open.guests, step: open.step },
  }
  const later = (state: WholeState, power: WholeState["power"] = null) =>
    after({ ...withTown(state, { tank: TANK.can }), power }, 200).town!

  it("take no more fuel or filter for the wing", () => {
    expect(burnsInADay(open)).toBe(burnsInADay(boarded))
    expect(later(open).tank).toBe(later(boarded).tank)
  })

  it("hold in it as well: nobody who has a room there works in the dark, or in bad air", () => {
    const lives: WholeState = withRoomFor(open, WHO, guestRooms[1])
    const day = atTime(lives, 15 * HOUR)
    expect(isAtIt(day, WHO, config)).toBe(true)
    expect(isAtIt(cutPower(day), WHO, config)).toBe(false)
    expect(isAtIt(withAir(day, AIR.badBelow - 1), WHO, config)).toBe(false)
  })
})
