import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { innPlan, innWorld as realInn } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type Guest,
  type MouseState,
} from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf } from "@/src/sim/world"
import { wanting } from "./coffeeTime"
import { guestIn, morning, NEVER, untilSo } from "./downstairs"
import { partyNight, singerOf } from "./party"
import { fitting } from "./tired"
import { buildWorld } from "@/src/sim/buildWorld"
import { copy } from "./checkedGame"

describe("a guest up and about in their room", () => {
  const start = createGame(realInn, { seed: 1, players: ["ann"] })
  const [room, { mouse, atDesk, interiorEntrance, hallwayEntrance }] =
    Object.entries(realInn.guestRooms).find(([, each]) => each.mouse)!
  const LOOSE = { place: interiorEntrance, random: 1, sits: 1 }
  const staying = start.guests.find((each) => each.room === room)!
  const withThem = (change: Partial<Guest>, more: Partial<GameState> = {}) => ({
    ...{ ...start, ...more },
    guests: start.guests.map((each) =>
      each === staying ? fitting({ ...each, ...change }) : each,
    ),
  })
  const isTaken = (data: GameState, world = realInn) =>
    stateOf(copy(data), world) !== null
  const { doorway } = realInn.rooms[room].doors.find(
    ({ to }) => to.room === "hallway",
  )!
  const rising = { rises: 1, from: "desk", then: "toBed" } as const
  const DOINGS = [
    ...(["sleeping", "reading", "working", "toBed", "toDesk"] as const),
    ...(["toDoor", "panics", "trembles", "calmsDown"] as const),
    ...[
      { flees: 1 },
      { upset: 0 },
      rising,
      { ...rising, from: "bed" as const },
    ],
    ...(["reading", "working", "toBed", "toDesk", rising] as const).map(
      (then) => ({ upset: 1, then }),
    ),
  ]

  /** Those with which they may be out in the hallway. */
  const isOut = (doing: Guest["doing"]) =>
    doing === "panics" ||
    doing === "trembles" ||
    (typeof doing === "object" && "flees" in doing)

  it("is in that room, or in the hallway for a mouse", () => {
    const inDoorway = middleOf(doorway!)
    const isTaken = (data: GameState) =>
      stateOf(copy({ ...data, mice: { [room]: LOOSE } }), realInn) !== null
    for (const doing of DOINGS) {
      const change = { doing, mouseSteps: 1 }
      expect(isTaken(withThem({ ...change, place: interiorEntrance }))).toBe(
        true,
      )
      for (const place of [hallwayEntrance, inDoorway])
        expect(isTaken(withThem({ ...change, place }))).toBe(isOut(doing))
      const elsewhere = realInn.guestRooms["room-1"].interiorEntrance
      expect(isTaken(withThem({ ...change, place: elsewhere }))).toBe(false)
    }
  })

  it("is out for a mouse only once it has come, and frightened them", () => {
    for (const doing of ["panics", "trembles", { flees: 0 }] as const) {
      const out = withThem({ doing, mouseSteps: 1, place: hallwayEntrance })
      const isTakenWith = (mouse: MouseState) =>
        isTaken({ ...out, mice: { [room]: mouse } })
      expect(isTakenWith("notYet")).toBe(false)
      expect(isTakenWith(LOOSE)).toBe(true)
      const calm = withThem({ doing, place: hallwayEntrance })
      expect(isTaken({ ...calm, mice: { [room]: LOOSE } })).toBe(false)
    }
    const behind = withThem({ doing: "toDoor", place: interiorEntrance })
    expect(isTaken(behind)).toBe(true)
  })

  it("goes back to nothing that they can't have been walked in on at", () => {
    const toDoor = { rises: 1, from: "bed", then: "toDoor" } as const
    for (const then of ["sleeping", "panics", toDoor, { upset: 0 }]) {
      const doing = { upset: 0, then } as Guest["doing"]
      expect(isTaken(withThem({ doing, place: interiorEntrance }))).toBe(false)
    }
  })

  it("goes to no desk where there is none", () => {
    const { atDesk: _, ...bare } = innPlan.guestRooms[room]
    void _
    const world = buildWorld({
      ...innPlan,
      guestRooms: { ...innPlan.guestRooms, [room]: bare },
    })
    const toDesk = { rises: 1, from: "bed", then: "toDesk" } as const
    const angry = { upset: 0, then: "working" } as const
    const kept = { upset: 0, then: toDesk } as const
    for (const doing of ["toDesk", toDesk, angry, kept] as const) {
      const going = withThem({ doing, place: atDesk! })
      expect(isTaken(going)).toBe(true)
      expect(isTaken(going, world)).toBe(false)
    }
  })

  it("is up for a mouse only in a room that gets one", () => {
    const other = start.guests.find(
      (each) => each.wasHere && each.room !== room,
    )!
    const { interiorEntrance: place } = realInn.guestRooms[other.room!]
    const toDoor = { rises: 1, from: "bed", then: "toDoor" } as const
    for (const doing of ["toDoor", "panics", "trembles", toDoor] as const) {
      const guests = [fitting({ ...other, doing, place, mouseSteps: 1 })]
      expect(isTaken({ ...start, guests, keys: noKeys })).toBe(false)
    }
    const guests = [fitting({ ...other, doing: "toBed", place })]
    expect(isTaken({ ...start, guests, keys: noKeys })).toBe(true)
  })
  const noKeys = Object.fromEntries(
    Object.keys(start.keys).map((each) => [each, "rack"] as const),
  )

  it("can have the goose about, whatever it does, but only as it can be", () => {
    const withGoose = (state: unknown) =>
      ({ ...start, goose: state }) as GameState
    const person = { kind: "guest", id: start.guests[0].id }
    const goose = { place: hallwayEntrance, does: "stalks", since: 0 }
    for (const state of [
      ...["notYet", "gone", goose],
      ...[
        { ...goose, after: person, last: person, way: [interiorEntrance] },
        { ...goose, does: "charges", to: interiorEntrance },
        { ...goose, does: "bangs", door: Object.keys(start.doors)[0] },
      ],
    ])
      expect(isTaken(withGoose(state))).toBe(true)
    for (const state of [
      ...[undefined, null, {}, "calm"],
      ...[
        { ...goose, place: { x: -1e9, y: 0 } },
        { ...goose, does: "sleeps" },
        { ...goose, after: "ann" },
        { ...goose, way: [] },
        { ...goose, door: "cellar" },
      ],
    ])
      expect(isTaken(withGoose(state))).toBe(false)
  })

  it("runs from the goose only once it has bitten them", () => {
    const place = interiorEntrance
    const bitten = { steps: 0 }
    const doing = "toBed" as const
    const has = (gooseBit?: "first" | "later" | true) =>
      isTaken(
        withThem({
          doing,
          place,
          bitten,
          ...(gooseBit && { gooseBit }),
        } as object),
      )
    const bites = [has("first"), has("later"), has(true), has()]
    expect(bites).toEqual([true, true, false, false])
  })

  it("can have a mouse of the inn, about or not, and no other", () => {
    expect(mouse).toBeDefined()
    const { sits } = CONFIG.mouse
    const withMouse = (state: unknown, name = room) =>
      ({ ...start, mice: { [name]: state } }) as GameState
    const way = [hallwayEntrance]
    for (const state of [
      ...["notYet", "gone", LOOSE],
      ...[
        { ...LOOSE, way },
        { ...LOOSE, way, flees: true },
      ],
    ])
      expect(isTaken(withMouse(state))).toBe(true)
    const nowhere = { x: -1e9, y: 0 }
    for (const state of [
      ...["fixed", null, {}, { ...LOOSE, way: [] }],
      ...[
        { ...LOOSE, place: nowhere },
        { ...LOOSE, way: [nowhere] },
      ],
      ...[
        { ...LOOSE, sits: sits.to + 1 },
        { ...LOOSE, random: -1 },
      ],
    ])
      expect(isTaken(withMouse(state))).toBe(false)
    expect(isTaken(withMouse("notYet", "room-1"))).toBe(false)
    expect(isTaken({ ...start, mice: {} })).toBe(false)
    const steps = stepsIn(CONFIG.panic.costsMoreAfter, CONFIG)
    expect(isTaken(withThem({ mouseSteps: steps }))).toBe(true)
    for (const mouseSteps of [steps + 1, 1.5, -1])
      expect(isTaken(withThem({ mouseSteps }))).toBe(false)
  })
})

describe("the day a guest has decided for, in a state from outside", () => {
  const start = createGame(realInn, { seed: 1, players: ["ann"] })
  const isTaken = (change: Partial<Guest>) => {
    const guests = start.guests.map((each) => ({ ...each, ...change }))
    return stateOf(copy({ ...start, guests }), realInn) !== null
  }
  const outing = { at: 600, lasts: 100 }

  it("has come, and is that of the outing they decided on", () => {
    expect(isTaken({ decided: 0 })).toBe(true)
    expect(isTaken({ decided: 0, outing })).toBe(true)
    for (const decided of [1, -1, 0.5]) expect(isTaken({ decided })).toBe(false)
    expect(isTaken({ outing })).toBe(false)
    expect(
      isTaken({ decided: 0, outing: { ...outing, at: outing.at + 1440 } }),
    ).toBe(false)
  })
})

describe("a hangover, in a state from outside", () => {
  const start = createGame(realInn, { seed: 1, players: ["ann"] })
  const { id } = start.guests.find(({ hungover }) => hungover)!
  const withThem = (change: Partial<Guest>, state = start): GameState => ({
    ...state,
    guests: state.guests.map((each) =>
      each.id === id ? { ...each, ...change } : each,
    ),
  })
  const isTaken = (data: unknown) => stateOf(copy(data), realInn) !== null
  const over = stepsIn(CONFIG.hangover.until - CONFIG.startMinute, CONFIG)

  it("is of who is here to party, and can have made them want quiet", () => {
    expect(isTaken(start)).toBe(true)
    for (const bothered of [
      { woken: 1 },
      { disturbed: true },
      { heardSinging: true },
    ] as const)
      for (const hungover of [true, undefined] as const)
        expect(
          isTaken(withThem({ ...bothered, hungover, wantedQuiet: true })),
        ).toBe(true)
  })

  it.each<[string, unknown]>([
    ["of who is here for something else", withThem({ purpose: "rest" })],
    [
      "that wanted quiet of who is here for something else",
      withThem({
        ...{ purpose: "work", hungover: undefined },
        ...{ woken: 1, wantedQuiet: true },
      }),
    ],
    [
      "that wanted quiet when nobody bothered them",
      withThem({ wantedQuiet: true }),
    ],
    ["late in the day", { ...start, step: over + 1 }],
    ["that is none", withThem({ hungover: false as unknown as true })],
  ])("isn't one %s", (_, data) => expect(isTaken(data)).toBe(false))

  it("isn't of a guest who is here for nothing that is known", () => {
    for (const purpose of [undefined, "toString", "holiday"])
      expect(isTaken(withThem({ purpose: purpose as Guest["purpose"] }))).toBe(
        false,
      )
  })
})

describe("somebody drunk, in a state from outside", () => {
  const home = Array.from({ length: 350 }).reduce<GameState>(
    (state) => tick(realInn, state, {}),
    partyNight(realInn, { players: ["ann"] }),
  )
  // Of whom one is on their way along the hallway
  const singer = singerOf(home)
  const withThem = (change: Partial<Guest>): GameState => ({
    ...home,
    guests: home.guests.map((each) =>
      each.id === singer.id ? { ...each, ...change } : each,
    ),
  })
  const isTaken = (data: unknown) => stateOf(copy(data), realInn) !== null
  const { step } = home
  const { from, to } = CONFIG.singing.again.after
  const says = (line: LineId) => ({ says: { line, since: step } })

  it("sings, or was asked not to", () => {
    expect(singer.tipsy?.voice).toBe("loudly")
    expect(isTaken(home)).toBe(true)
    const quiet = { ...singer, says: undefined }
    for (const change of [
      { tipsy: { voice: "loudly", again: from } },
      { tipsy: { voice: "softly" }, ...says("singsSoftly") },
      { ...quiet, tipsy: { hushed: step } },
      { ...quiet, tipsy: { hushed: step - to + 2, again: to - 1 } },
      { tipsy: { hushed: step }, ...says("saysSorry") },
    ] as const)
      expect(isTaken(withThem(change)), JSON.stringify(change.tipsy)).toBe(true)
  })

  it.each<[string, Partial<Guest>]>([
    ["at another voice", { tipsy: { voice: "badly" as "softly" } }],
    ["who neither sings nor was asked not to", { tipsy: {} }],
    ["who does both", { tipsy: { voice: "loudly", hushed: step } }],
    ["who was asked later", { tipsy: { hushed: step + 1 } }],
    [
      "who should have begun again",
      { says: undefined, tipsy: { hushed: step - from, again: from } },
    ],
    [
      "who begins again a second time",
      { tipsy: { voice: "softly", again: from }, ...says("singsSoftly") },
    ],
    ["who begins again at once", { tipsy: { voice: "loudly", again: 1 } }],
    ["who begins again late", { tipsy: { voice: "loudly", again: to } }],
    ["who has no hangover to come", { hungover: undefined }],
    ["who is on their way out", { plan: "goOut" }],
    [
      "who is in their room",
      { place: realInn.guestRooms[singer.room!].guestDestination },
    ],
    ["who sings, but was asked not to", { tipsy: { hushed: step } }],
    ["who sings another song", says("singsSoftly")],
  ])("isn't one %s", (_, change) =>
    expect(isTaken(withThem(change))).toBe(false),
  )

  it("is the only one who sings, and wakes only who has a room", () => {
    const [other] = home.guests.filter(({ id }) => id !== singer.id)
    const withOther = (change: Partial<Guest>) => ({
      ...home,
      guests: home.guests.map((each) =>
        each === other ? { ...each, ...change } : each,
      ),
    })
    expect(isTaken(withOther({ heardSinging: true }))).toBe(true)
    expect(isTaken(withOther({ heardSinging: false as unknown as true }))).toBe(
      false,
    )
    expect(isTaken(withOther(says("sings")))).toBe(false)
    const waits = createGame(realInn, { seed: 1, players: ["ann"] })
    const guests = waits.guests.map((guest) =>
      guest.wasHere ? guest : { ...guest, heardSinging: true },
    )
    expect(isTaken({ ...waits, guests })).toBe(false)
  })
})

describe("somebody who works in the lobby", () => {
  const shift = { from: 10 * 60, until: 17 * 60 }
  const work = { purpose: "work", worksHere: true, shift } as const
  const start = morning({ change: { ...work, leavesMess: true } })
  const down = untilSo(start, (each) => guestIn(each).plan === "sit").at(-1)!
  const isTaken = (state: GameState, change: Partial<Guest>) => {
    const guests = state.guests.map((each) => ({ ...each, ...change }))
    return stateOf(copy({ ...state, guests }), realInn) !== null
  }

  it("is taken before it, there, and with no work today", () => {
    expect(isTaken(start, {})).toBe(true)
    expect(isTaken(down, {})).toBe(true)
    expect(isTaken(down, { shift: undefined })).toBe(true)
  })

  it.each<[string, GameState, Partial<Guest>]>([
    ["is here for something else", down, { purpose: "vacation" }],
    ["goes out to work", down, { worksHere: undefined }],
    ["is done before they begin", down, { shift: { ...shift, until: 600 } }],
    ["works on another day", down, { shift: { from: 2040, until: 2460 } }],
    ["works from half a minute on", down, { shift: { ...shift, from: 600.5 } }],
    ["is to go out too", down, { outing: { at: 700, lasts: 60 } }],
    ["is on their way out", start, { plan: "goOut", doing: undefined }],
    ["leaves a mess with no work", start, { shift: undefined }],
    [
      "leaves a mess as they only sit there",
      down,
      { shift: undefined, leavesMess: true },
    ],
  ])("is refused who %s", (_, state, change) => {
    expect(isTaken(state, change)).toBe(false)
  })
})

describe("somebody who fetches a coffee", () => {
  const planIs = (plan: Guest["plan"]) => (state: GameState) =>
    guestIn(state).plan === plan
  const start = wanting(true)
  const goes = untilSo(start, planIs("getCoffee"), NEVER).at(-1)!
  const there = untilSo(goes, planIs("atMachine"), NEVER).at(-1)!
  const gets = tick(realInn, there, {}, NEVER)
  const sits = untilSo(gets, planIs("sit"), NEVER).at(-1)!
  const goesUp = untilSo(sits, planIs("goUp"), NEVER).at(-1)!
  const isTaken = (state: GameState, change: Partial<Guest> = {}) => {
    const guests = state.guests.map((each) => ({ ...each, ...change }))
    return stateOf(copy({ ...state, guests }), realInn) !== null
  }

  it("is taken all the way, also once they have found none", () => {
    for (const each of [start, goes, there, gets, sits, goesUp]) {
      expect(isTaken(each)).toBe(true)
      expect(isTaken(each, { noCoffee: true })).toBe(true)
    }
  })

  it("is taken all the way with a hangover too, but not to sit without a wish for one", () => {
    const ill = { purpose: "party", hungover: true } as const
    for (const each of [start, goes, there, gets, sits, goesUp])
      expect(isTaken(each, ill)).toBe(true)
    expect(isTaken(sits, { ...ill, cup: undefined, craving: undefined })).toBe(
      false,
    )
  })

  const craving = guestIn(start).craving!
  const { rises } = CONFIG.coffee
  it.each<[string, GameState, Partial<Guest>]>([
    ["drinks none", goes, { craving: undefined }],
    ["drinks none, but has a cup", sits, { craving: undefined }],
    [
      "minds that there is none, and drinks none",
      start,
      {
        ...{ craving: undefined, noCoffee: true },
      },
    ],
    ["goes to no seat after it", goes, { seat: undefined }],
    ["goes to it and does something", goes, { doing: "sitting" }],
    ["fills a cup elsewhere", there, { place: realInn.desk }],
    ["has a cup before they get there", goes, { cup: 700 }],
    ["takes it up to their room", goesUp, { cup: 700 }],
    ["has half a minute left in it", sits, { cup: 700.5 }],
    ["wants it too much", start, { craving: { ...craving, level: 100_001 } }],
    ["wants it from later on", start, { craving: { ...craving, at: 601 } }],
    ["wants it at no rate", start, { craving: { ...craving, rises: 0 } }],
    ["wants it too fast", start, { craving: { ...craving, rises: rises.to } }],
  ])("is refused who %s", (_, state, change) => {
    expect(isTaken(state, change)).toBe(false)
  })

  it("is refused with another who fetches one at once", () => {
    const [guest] = there.guests
    const seat = realInn.seats.find(({ id }) => id !== guest.seat)!.id
    const other = { ...guest, id: "other", seat }
    const both = { ...there, guests: [guest, other] }
    expect(stateOf(copy(both), realInn)).toBeNull()
  })
})

describe("somebody who comes down to sit in the lobby", () => {
  const goes = untilSo(morning(), (each) => guestIn(each).plan === "goSit")
  const setsOff = goes[1]
  const walks = goes.at(-1)!
  const sits = untilSo(walks, (each) => guestIn(each).plan === "sit").at(-1)!
  const getsUp = untilSo(sits, (each) => guestIn(each).plan === "goUp").at(-1)!
  const goesUp = untilSo(getsUp, (each) => !guestIn(each).seat).at(-1)!
  const isTaken = (state: GameState) => stateOf(copy(state), realInn) !== null
  const withThem = (state: GameState, change: Partial<Guest>): GameState => ({
    ...state,
    guests: state.guests.map((each) => ({ ...each, ...change })),
  })
  const { seat } = guestIn(sits)
  const other = realInn.seats.find(({ id }) => id !== seat)!

  it("is taken all the way", () => {
    for (const each of [setsOff, walks, sits, getsUp, goesUp])
      expect(isTaken(each)).toBe(true)
  })

  it.each<[string, GameState, Partial<Guest>]>([
    ["goes to no seat", walks, { seat: undefined }],
    ["goes to one that there isn't", walks, { seat: "armchair-9" }],
    ["does something on the way", walks, { doing: "sitting" }],
    ["sits in no seat", sits, { seat: undefined }],
    ["sits in another than theirs", sits, { seat: other.id }],
    ["sits beside it", sits, { place: other.beside }],
    ["sleeps there", sits, { doing: "reading" }],
    ["sits there with a plan to stay in their room", sits, { plan: "stay" }],
    [
      "sits in none, in their room",
      sits,
      {
        ...{ plan: "stay", seat: undefined },
        place: realInn.guestRooms["room-4"].guestDestination,
      },
    ],
    ["gets up from there and is out", getsUp, { plan: "goOut" }],
    [
      "gets up to go to the desk",
      getsUp,
      {
        doing: { rises: 1, from: "seat", then: "toDesk" },
      },
    ],
    ["has no room to go back to", sits, { room: null }],
    ["keeps the seat on the way up", goesUp, { seat }],
    ["reads on the way up", goesUp, { doing: "reading" }],
    ["has one while they read", setsOff, { doing: "reading" }],
    ["is dizzy with a hangover", sits, { purpose: "party", hungover: true }],
    [
      "waits for a towel",
      sits,
      {
        ...{ calledAt: 0, wants: { what: "towel", since: sits.step } },
      },
    ],
  ])("is refused who %s", (_, state, change) => {
    expect(isTaken(withThem(state, change))).toBe(false)
  })

  it("is refused as a second in one seat, or while a mouse is still to come", () => {
    const [guest] = sits.guests
    const second = { ...guest, id: "second", room: "room-2" }
    expect(isTaken({ ...sits, guests: [guest, second] })).toBe(false)
    const { down } = other
    const beside = { ...second, seat: other.id, place: down }
    expect(isTaken({ ...sits, guests: [guest, beside] })).toBe(true)
    const inRoom3 = withThem(sits, { room: "room-3" })
    const keys = { ...sits.keys, "room-4": "rack" as const }
    expect(isTaken({ ...inRoom3, keys })).toBe(true)
    const mice = { "room-3": "notYet" } as const
    expect(isTaken({ ...inRoom3, keys, mice })).toBe(false)
  })
})
