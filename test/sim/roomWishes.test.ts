import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedOf, wayToBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { webOverBed } from "@/src/sim/cobwebs"
import { CONFIG } from "@/src/sim/config"
import { type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isInReach } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Linen, type Want } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { whereItGoes } from "@/src/sim/whereTo"
import {
  distance,
  findRoom,
  middleOf,
  type Place,
  type Rect,
} from "@/src/sim/world"
import { dusted } from "../dusted"
import { frozenTick } from "./frozen"
import { askedAt } from "./heard"
import { at, DAY, HOUR, until } from "./saturday"
import { asleepSince, awakeSince, onlyResting, outOfBed } from "./tired"
import { HOLD, PRESS, guestOf, playerOf, withGuest } from "./states"
import { busyMorning } from "./busyMorning"

const { playerHalfSize: half } = CONFIG
const ROOM = "room-3"
const CALLER = "sleeper-room-3-1"
const CALLS = 9 * HOUR
const { hallwayEntrance } = world.guestRooms[ROOM]
const { behind } = world.counter!
const BY_PHONE: Place = {
  x: middleOf(world.phone!).x,
  y: behind.y + behind.height - half - 1,
}
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const canOf = (state: GameState) =>
  interactionsOf(world, state, playerOf(state), CONFIG)

/** Somewhere in the room from where a player reaches this, clear of what stands there. */
const beside = (
  thing: Rect,
  isSo: (place: Place) => boolean = () => true,
): Place => {
  const { reach, unitsPerTile } = CONFIG
  const room = world.rooms[ROOM]
  const gap = unitsPerTile / 4
  for (let y = thing.y - reach; y <= thing.y + thing.height + reach; y += gap)
    for (let x = thing.x - reach; x <= thing.x + thing.width + reach; x += gap)
      if (
        findRoom(world, { x, y }) === ROOM &&
        isInReach({ x, y }, thing, CONFIG) &&
        !isStuck({ x, y }, room, CONFIG) &&
        isSo({ x, y })
      )
        return { x, y }
  throw new Error("Nobody can get at it")
}

/** Everybody who stays reads in bed all day, and nothing else is to be done. */
const inn = (place: Place): GameState => {
  const game = busyMorning(world, { seed: 1, players: ["ann"] })
  const state: GameState = {
    ...{ ...game, mud: [], mice: { [ROOM]: "gone" }, ...dusted(world) },
    phone: { ...game.phone, day: 0 },
    guests: game.guests
      .filter(({ wasHere }) => wasHere)
      .map((guest) => ({
        ...{ ...outOfBed(onlyResting(guest)), doing: "reading" },
        busyUntil: DAY,
        ...awakeSince(8 * HOUR),
      })),
    players: [{ id: "ann", place }],
  }
  return at(state, CALLS - 1)
}
/** The caller has said so many steps ago that they want this. */
const wanting = (what: Want, place: Place, ago = 0): GameState => {
  const state = inn(place)
  const wants = { what, since: state.step - ago } as const
  return withGuest(state, CALLER, { wants, calledAt: 0 })
}
/** They have rung for this, and have just said so. */
const askedFor = (what: Want, start = inn(BY_PHONE)): GameState => {
  const calls = [{ at: CALLS, by: CALLER, what }]
  const ringing = until(
    world,
    { ...start, phone: { ...start.phone, calls } },
    ({ phone }) => phone.rings !== undefined,
  ).at(-1)!
  let state = step(ringing, { ann: PRESS })
  const { line, since } = playerOf(state).talk!
  while (state.step < askedAt(line, since)) state = step(state)
  return state
}
/** What the next calls are about, which nobody has settled yet, for many of them. */
const mayAsk = (start: GameState): ReadonlySet<Want | undefined> =>
  new Set(
    Array.from({ length: 24 }, (_, random) => {
      const phone = { ...start.phone, random, calls: [{ at: CALLS }] }
      return until(
        world,
        { ...start, phone },
        ({ phone: { rings } }) => rings !== undefined,
      ).at(-1)!.phone.calls[0].what
    }),
  )
const LATE = stepsIn(CONFIG.phone.lateAfter, CONFIG)
const saved = (state: GameState) => {
  const read = readSave(writeSave(state), { world })
  if (!read.ok) throw new Error("It can't be read")
  return read.state
}

describe("a call about a full bin", () => {
  const bin = world.rooms[ROOM].bin!
  const byBin = beside(bin)
  const full = (ago = 0): GameState => {
    const state = wanting("bin", byBin, ago)
    return { ...state, bins: { ...state.bins, [ROOM]: CONFIG.binHolds } }
  }

  it("is one of those that come, and has their bin full from then on", () => {
    expect(mayAsk(inn(hallwayEntrance))).toContain("bin")
    const start = inn(BY_PHONE)
    expect(start.bins[ROOM]).toBeLessThan(CONFIG.binHolds)
    const state = askedFor("bin", start)
    expect(guestOf(state, CALLER).wants).toEqual({
      ...{ what: "bin", since: state.step },
    })
    expect(state.bins[ROOM]).toBe(CONFIG.binHolds)
    expect(state.phone.last).toBe("bin")
    expect(saved(state)).toEqual(state)
  })

  it("has a bigger one full to its brim, too", () => {
    const { holds } = CONFIG.innShop.biggerBins
    const start: GameState = { ...inn(BY_PHONE), innOwns: ["biggerBins"] }
    expect(askedFor("bin", start).bins[ROOM]).toBe(holds)
  })

  it("is over once a player takes the bag out, and they are thankful", () => {
    const start = full()
    expect(guestOf(step(start), CALLER).wants).toBeDefined()
    expect(canOf(start).tap).toEqual({ kind: "takeOut", room: ROOM })
    const taken = step(step(start, { ann: PRESS }))
    expect(taken.bins[ROOM]).toBe(0)
    expect(guestOf(taken, CALLER).wants).toBeUndefined()
    expect(guestOf(taken, CALLER).says?.line).toBe("getsBinEmptied")
    expect(guestOf(taken, CALLER).disturbed).toBeUndefined()
  })

  it("costs them happiness once it has taken too long, and cooler thanks", () => {
    const start = step(full(LATE))
    expect(guestOf(start, CALLER).lateWish).toBe(true)
    const taken = step(step(start, { ann: PRESS }))
    expect(guestOf(taken, CALLER).says?.line).toBe("getsBinEmptiedLate")
  })
})

describe("a call about a cobweb over the bed", () => {
  const { id } = webOverBed(world, ROOM)!
  /** One hangs there, whatever else is swept. */
  const hung = (state: GameState): GameState => {
    const { [id]: _, ...webs } = state.webs
    void _
    return { ...state, webs }
  }
  /** Where a player sweeps it, and nothing else. */
  const bySweeping = () => {
    const web = world.rooms[ROOM].webs!.find((each) => each.id === id)!
    const start = hung(inn(hallwayEntrance))
    return beside(web, (place) => {
      const { hold } = canOf({ ...start, players: [{ id: "ann", place }] })
      return hold?.id === id
    })
  }

  it("is about the one that hangs nearest to it, in every room", () => {
    for (const room of Object.keys(world.guestRooms)) {
      const bed = middleOf(bedOf(world, room)!)
      const { on } = webOverBed(world, room)!
      for (const other of world.rooms[room].webs!)
        expect(distance(on, bed)).toBeLessThanOrEqual(distance(other.on, bed))
    }
  })

  it("comes only while it hangs there", () => {
    const start = inn(hallwayEntrance)
    expect(mayAsk(start)).not.toContain("cobweb")
    expect(mayAsk(hung(start))).toContain("cobweb")
    const state = askedFor("cobweb", hung(inn(BY_PHONE)))
    expect(guestOf(state, CALLER).wants?.what).toBe("cobweb")
    expect(saved(state)).toEqual(state)
  })

  it.each([
    [0, "getsCobwebSwept"],
    [LATE, "getsCobwebSweptLate"],
  ] as const)("is over once it is swept, %i steps later: %s", (ago, thanks) => {
    let state = hung(wanting("cobweb", bySweeping(), ago))
    state = step(state, { ann: PRESS })
    expect(guestOf(state, CALLER).wants).toBeDefined()
    for (let i = 0; i <= CONFIG.cobweb.workSteps; i += 1)
      state = step(state, { ann: HOLD })
    expect(guestOf(state, CALLER).wants).toBeUndefined()
    expect(guestOf(state, CALLER).says?.line).toBe(thanks)
  })
})

describe("a call for clean sheets", () => {
  const { spares } = CONFIG.linen
  const bed = bedOf(world, ROOM)!
  const BY_BED = wayToBed(
    ...([world, inn(hallwayEntrance).doors, ROOM] as const),
    ...([world.guestRooms[ROOM].interiorEntrance, CONFIG] as const),
  )!.beside
  const inHand = (state: GameState, is: Linen["is"]): GameState => ({
    ...state,
    linen: { "linen-1": { kind: "carried", by: "ann", is } },
    laundry: { ...state.laundry, sheets: spares - 1 },
  })
  const asleep = (state: GameState) =>
    withGuest(state, CALLER, asleepSince(8 * HOUR))

  it("comes only while there are any on the shelf that nobody else wants", () => {
    const start = inn(hallwayEntrance)
    const withSheets = (sheets: number) => ({
      ...start,
      laundry: { ...start.laundry, sheets },
    })
    expect(mayAsk(withSheets(1))).toContain("sheets")
    expect(mayAsk(withSheets(0))).not.toContain("sheets")
    const other = start.guests.find(({ id }) => id !== CALLER)!.id
    const wants = { what: "sheets", since: start.step } as const
    expect(
      mayAsk(withGuest(withSheets(1), other, { wants, calledAt: 0 })),
    ).not.toContain("sheets")
    const state = askedFor("sheets")
    expect(guestOf(state, CALLER).wants?.what).toBe("sheets")
    expect(saved(state)).toEqual(state)
  })

  it("is over as they are handed over, for the used ones", () => {
    const start = inHand(wanting("sheets", BY_BED), "clean")
    expect(canOf(start)).toEqual({
      ...{ tap: { kind: "giveSheets", guest: CALLER }, hold: null },
    })
    const given = step(start, { ann: PRESS })
    expect(guestOf(given, CALLER).wants).toBeUndefined()
    expect(guestOf(given, CALLER).says?.line).toBe("getsSheets")
    expect(given.linen).toEqual(inHand(start, "used").linen)
    expect(given.fixtures).toEqual(start.fixtures)
    expect(stateOf(given, world)).toBe(given)
    const late = inHand(wanting("sheets", BY_BED, LATE), "clean")
    const thanked = guestOf(step(late, { ann: PRESS }), CALLER)
    expect(thanked.says?.line).toBe("getsSheetsLate")
  })

  it("can be left by the bed of who sleeps, who has the used ones ready", () => {
    const start = asleep(inHand(wanting("sheets", BY_BED), "clean"))
    expect(canOf(start).tap).toEqual({
      ...{ kind: "leaveSheets", guest: CALLER, bed: bed.id },
    })
    const left = step(start, { ann: PRESS })
    expect(guestOf(left, CALLER)).toMatchObject({ doing: "sleeping" })
    expect(guestOf(left, CALLER).wants).toBeUndefined()
    expect(left.linen).toEqual(inHand(start, "used").linen)
  })

  it("isn't helped by used sheets, or by clean ones for who wants none", () => {
    const used = inHand(wanting("sheets", BY_BED), "used")
    expect(canOf(used).tap?.kind).toBe("putDown")
    expect(canOf(inHand(inn(BY_BED), "clean")).tap?.kind).toBe("putDown")
  })

  it("takes one of those in a basket, and leaves the others clean", () => {
    const start = inHand(wanting("sheets", BY_BED), "clean")
    const carried = { kind: "carried", by: "ann" } as const
    const both: GameState = {
      ...start,
      players: [{ ...playerOf(start), owns: ["basket"] }],
      linen: {
        "linen-1": { ...carried, is: "used" },
        "linen-2": { ...carried, is: "clean" },
        "linen-3": { ...carried, is: "clean" },
      },
    }
    const given = step(both, { ann: PRESS })
    expect(guestOf(given, CALLER).wants).toBeUndefined()
    expect(Object.values(given.linen).map(({ is }) => is)).toEqual([
      ...["used", "used", "clean"],
    ])
  })

  it("is only for the first of two who bring some at once", () => {
    const start = inHand(wanting("sheets", BY_BED), "clean")
    const both: GameState = {
      ...start,
      players: ["ann", "bob"].map((id) => ({ id, place: BY_BED })),
      linen: {
        ...start.linen,
        "linen-2": { kind: "carried", by: "bob", is: "clean" },
      },
    }
    const { linen } = step(both, { ann: PRESS, bob: PRESS })
    expect(linen).toMatchObject({
      ...{ "linen-1": { is: "used" }, "linen-2": { is: "clean", by: "bob" } },
    })
  })

  it("has the sheets show the way to who wants them", () => {
    const start = inHand(wanting("sheets", BY_BED), "clean")
    const goalsOf = (state: GameState) =>
      whereItGoes(world, state, playerOf(state), CONFIG).goals
    expect(goalsOf(start)).toEqual([{ kind: "bed", id: bed.id }])
    expect(goalsOf(inHand(inn(BY_BED), "clean"))).toEqual([])
  })
})
