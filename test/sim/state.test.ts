import { describe, expect, it } from "vitest"
import { cartAtHome } from "@/src/sim/cart"
import { CONFIG } from "@/src/sim/config"
import { openingOf } from "@/src/sim/opening"
import { seedRandom } from "@/src/shared/sim/random"
import { createGame, firstLaundry } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { box, roomAt, type Point } from "@/src/sim/world"
import { inRoom } from "../places"
import { quietInn as innWorld } from "../quietInn"

const starts = innWorld.playerStarts

describe("createGame", () => {
  it("draws who phones, who is hired, and what goes wrong each by itself", () => {
    for (const seed of [1, 2, 7]) {
      const game = createGame(innWorld, { seed, players: ["ann"] })
      const { phone, bookings, maid, troubles } = game
      const drawn = [phone, bookings, maid, troubles].map(
        ({ random }) => random,
      )
      expect(new Set([game.random, ...drawn]).size).toBe(5)
    }
  })

  it("starts at step 0, with one player in the manager's room, every key on the rack, every door closed, a guest at the desk with their mud on the floor, and no payments", () => {
    const begun = {
      step: 0,
      inspections: [],
      playFrom: 0,
      // After all that is drawn for the guests and their mud
      random: openingOf(innWorld, seedRandom(7)).random,
      players: [{ id: "ann", place: starts[0] }],
      fixtures: {
        "bed-3": { done: true, work: 0 },
        "bed-1": { done: false, work: 0 },
        "bed-5": { done: true, work: 0 },
        "bed-2": { done: true, work: 0 },
        "bed-4": { done: true, work: 0 },
        "coffee-machine": { done: false, work: 0 },
      },
      mice: { "room-3": "notYet" },
      goose: "notYet",
      grudge: null,
      gooseReturns: null,
      litter: Object.fromEntries(
        // Only room 1 is to be made up.
        Object.entries(innWorld.rooms).flatMap(([room, { litter }]) =>
          litter.map(({ id, x, y, startsAway }) => [
            id,
            room === "room-1" && !startsAway
              ? { kind: "floor", x, y }
              : { kind: "putAway" },
          ]),
        ),
      ),
      bins: {
        "room-3": innWorld.rooms["room-3"].bin!.startsWith,
        "room-1": innWorld.rooms["room-1"].bin!.startsWith,
        "room-5": innWorld.rooms["room-5"].bin!.startsWith,
        "room-2": innWorld.rooms["room-2"].bin!.startsWith,
        "room-4": innWorld.rooms["room-4"].bin!.startsWith,
      },
      cans: { "supply-closet": 0 },
      dumpsters: { street: 0 },
      // None has been taken out of a bin yet.
      bags: {},
      towels: {},
      cups: {},
      trays: {},
      keepsakes: {},
      linen: {},
      luggage: {},
      cart: cartAtHome(innWorld, CONFIG),
      numbers: {},
      wrongNumbers: {},
      laundry: firstLaundry(CONFIG),
      fire: { fed: CONFIG.startMinute, work: 0 },
      power: null,
      bat: null,
      smoke: null,
      stormIn: null,
      wind: null,
      visit: null,
      inspector: null,
      ...{ party: null, partyWaits: null, wedding: null },
      tips: 0,
      shoe: null,
      webs: {},
      boards: {},
      junk: {},
      keys: {
        ...{ "room-3": "rack", "room-1": "rack", "room-5": "rack" },
        ...{ "room-2": "rack", "room-4": "rack" },
      },
      // Every door of the inn, each once
      doors: Object.fromEntries(
        Object.values(innWorld.rooms).flatMap(({ doors }) =>
          doors.map(({ id }) => [id, false]),
        ),
      ),
      // Where it lies is tested in busyStart.test.ts.
      mud: expect.any(Array) as unknown,
      guests: [
        {
          ...{ id: "soaked-guest", look: 0 },
          personality: "ordinary",
          ...{ cameOn: 0, checksOut: 1 },
          trait: expect.any(String) as unknown,
          purpose: expect.any(String) as unknown,
          worksHere: openingOf(innWorld, seedRandom(7)).guests[0].worksHere,
          craving: openingOf(innWorld, seedRandom(7)).guests[0].craving,
          // After a night without any sleep
          tired: {
            ...{ level: CONFIG.tiredness.full, at: CONFIG.startMinute },
            ...{ rises: expect.any(Number) as unknown, isFalling: false },
            falls: expect.any(Number) as unknown,
          },
          restless: {
            ...{ level: 0, at: CONFIG.startMinute },
            rises: expect.any(Number) as unknown,
          },
          alarm: expect.any(Number) as unknown,
          place: inRoom("lobby", { x: 16000, y: 27520 }),
          plan: "wait",
          room: null,
          asked: false,
          moved: false,
          wrong: null,
          looked: 0,
          wet: true,
          sinceMud: expect.any(Number) as unknown,
          waited: null,
          unanswered: 0,
        },
      ],
      // When is tested in arrivals.test.ts.
      arrivals: {
        ...{ day: 0, came: 0 },
        due: Array.from({ length: 3 }, () => expect.any(Number) as unknown),
      },
      phone: { random: seedRandom(~7), day: -1, calls: [] },
      bookings: { random: seedRandom(~7 - 3), day: -1 },
      maid: { random: seedRandom(~7 - 1), day: -1 },
      troubles: { random: seedRandom(~7 - 2), day: -1, due: [], seen: [] },
      clocks: null,
      bell: null,
      lockedIn: null,
      oldKeys: {},
      ...{ feud: null, feudWaits: null, bus: null, nap: null },
      ring: null,
      foam: null,
      leaks: {},
      buckets: {},
      brokenBed: null,
      payments: [],
      takenBefore: 0,
      spent: { mortgage: 0, shop: 0, wages: 0 },
      paidUp: -1,
      closedRooms: [],
      wrongHook: null,
      stormHit: {},
      reopensOn: {},
      innOwns: [],
      kitchen: null,
      extras: { fullDays: [], coffeeBreaks: [] },
    }
    // What events have besides needs no line here, as a type sees to it that it is there.
    const game: object = createGame(innWorld, { seed: 7, players: ["ann"] })
    const known = Object.entries(game).filter(([field]) =>
      Object.hasOwn(begun, field),
    )
    expect(Object.fromEntries(known)).toEqual(begun)
  })

  it("has as much in the bin of any room as the world says, and no bin where there is none", () => {
    const bin = { ...box(1, 1, 1, 1), startsWith: 1 }
    const { rooms } = innWorld
    const world = {
      ...innWorld,
      rooms: { lobby: { ...rooms.lobby, bin }, hallway: rooms.hallway },
    }
    const { bins } = createGame(world, { seed: 7, players: ["ann"] })
    expect(bins).toEqual({ lobby: 1 })
  })

  it("has everything on the floor of any room lie where it is", () => {
    const cup = { ...box(1, 1, 1, 1), id: "cup", kind: "tray" } as const
    const { rooms } = innWorld
    const lobby = { ...rooms.lobby, litter: [cup] }
    const hallway = { ...rooms.hallway, litter: [{ ...cup, id: "mug" }] }
    const world = { ...innWorld, rooms: { lobby, hallway } }
    const { litter } = createGame(world, { seed: 7, players: ["ann"] })
    const lyingAt = ({ x, y }: Point) => ({ kind: "floor", x, y })
    expect(litter).toEqual({
      cup: lyingAt(lobby.litter[0]),
      mug: lyingAt(hallway.litter[0]),
    })
  })

  it("starts with the opening scene if asked to, and is otherwise the same", () => {
    const options = { seed: 7, players: ["ann", "bob"] }
    expect(createGame(innWorld, { ...options, scene: true })).toEqual({
      ...createGame(innWorld, options),
      playFrom: null,
    })
  })

  it("starts each player at a place of their own, in the order given", () => {
    const players = ["bob", "ann", "cid"]
    expect(createGame(innWorld, { seed: 7, players }).players).toEqual([
      { id: "bob", place: starts[0] },
      { id: "ann", place: starts[1] },
      { id: "cid", place: starts[2] },
    ])
  })

  it("has players share places when there are more of them", () => {
    const world = { ...innWorld, playerStarts: starts.slice(0, 2) }
    const players = ["ann", "bob", "cid", "dee", "eve"]
    const places = createGame(world, { seed: 7, players }).players.map(
      ({ place }) => place,
    )
    expect(places).toEqual([0, 1, 0, 1, 0].map((index) => starts[index]))
  })

  it("starts each player where they can walk", () => {
    const players = ["ann", "bob", "cid", "dee", "eve"]
    for (const { place } of createGame(innWorld, { seed: 7, players }).players)
      expect(
        isStuck(place, innWorld.rooms[roomAt(innWorld, place)], CONFIG),
      ).toBe(false)
  })

  it("refuses two players with the same id", () => {
    expect(() =>
      createGame(innWorld, { seed: 7, players: ["ann", "bob", "ann"] }),
    ).toThrow("Two players have the same id: ann, bob, ann")
  })
})
