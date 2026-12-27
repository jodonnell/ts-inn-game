import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { doorCardOf } from "@/src/render/doorCards"
import { bedOf, isAsleep, isInBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { wrongIn } from "@/src/sim/faults"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { jobsIn } from "@/src/sim/jobs"
import { carriedBy, litterIn } from "@/src/sim/litter"
import { dayReportOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, isDownstairs, stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { Story } from "./play"
import {
  at,
  DAY,
  drawnToday,
  fridayNight,
  HOUR,
  minutesOf,
  NO_TROUBLE,
  NOBODY_COMES,
  QUIET_DAYS,
  until,
} from "./saturday"
import { aTowel, towelsOf } from "./towelsOf"
import { withoutSally } from "./withoutSally"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"
import { dusted } from "../dusted"
import { disturbGuests } from "@/src/sim/intruding"
import { lineSteps } from "@/src/sim/speech"
import { busyMorning } from "./busyMorning"

/** A room with its door in the front, and one with it in the back. */
const FRONT = "room-3"
const BACK = "room-2"

const guestIn = ({ guests }: GameState, room: string) =>
  guests.find((guest) => guest.room === room)!
const withGuestIn = (
  state: GameState,
  room: string,
  change: Partial<Guest>,
): GameState => ({
  ...state,
  guests: state.guests.map((each) =>
    each.room === room ? { ...each, ...change } : each,
  ),
})

type Options = Readonly<{
  seed?: number
  players?: readonly string[]
  rooms?: readonly string[]
  lasts?: number
  /** Counted from 0. */
  day?: number
}>

/**
 * Just before 9 AM of the first day, or another, with the guests of some rooms about to go
 * out and all others gone, and nothing to do in the inn.
 */
const beforeOuting = ({
  seed = 1,
  players = ["ann"],
  rooms = [FRONT],
  lasts = 2 * HOUR,
  day = 0,
}: Options = {}): GameState => {
  const game = busyMorning(world, { seed, players })
  const midnight = day * DAY
  const guests = game.guests
    .filter(({ room }) => room !== null && rooms.includes(room))
    .map((guest): Guest => ({
      ...outOfBed(onlyResting(guest)),
      doing: "reading",
      busyUntil: midnight + DAY,
      ...awakeSince(midnight + 8 * HOUR),
      restless: { ...atEase.restless, at: midnight + 8 * HOUR },
      decided: day,
      outing: { at: midnight + 9 * HOUR, lasts },
      ...(day > 0 && { checksOut: day + 1, alarm: midnight + 2 * DAY }),
    }))
  const isThere = (id: string) => guests.some((guest) => guest.id === id)
  const state: GameState = {
    ...{ ...game, guests, mud: [], ...dusted(world) },
    keys: Object.fromEntries(
      Object.entries(game.keys).map(([room, holder]) => [
        room,
        holder !== "rack" && isThere(holder.id) ? holder : "rack",
      ]),
    ),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
  }
  return at(state, midnight + 9 * HOUR - 1)
}

const isOut =
  (room: string) =>
  (state: GameState): boolean =>
    guestIn(state, room).plan === "out"

const isBackIn = (rooms: readonly string[]) => (state: GameState) =>
  rooms.every((room) => guestIn(state, room).plan === "stay")

/** What of a room isn't where it belongs, by its kind. */
const kindsOut = ({ litter }: GameState, room: string) =>
  world.rooms[room].litter
    .filter(({ id }) => litter[id].kind !== "putAway")
    .map(({ kind }) => kind)

const isMade = ({ fixtures }: GameState, room: string) =>
  fixtures[bedOf(world, room)!.id].done

describe.each([FRONT, BACK])("as the guest of %s goes out", (room) => {
  const states = until(world, beforeOuting({ rooms: [room] }), isOut(room))
  const left = states.findIndex((state) => wrongIn(world, state, room) !== null)

  it("they leave their bed unmade, and their towels and a thing or two on the floor", () => {
    const after = states[left]
    expect(isMade(after, room)).toBe(false)
    const kinds = kindsOut(after, room)
    expect(kinds).toContain("towels")
    expect(kinds.length).toBeGreaterThanOrEqual(2)
    expect(kinds.length).toBeLessThanOrEqual(3)
    // All of it on the floor of their room, where it may land
    const lying = litterIn(world, after, room)
    expect(lying.map(({ kind }) => kind)).toEqual(kinds)
    for (const { id, x, y } of lying) {
      const { landsAt } = world.rooms[room].litter.find(
        (each) => each.id === id,
      )!
      expect(landsAt).toContainEqual({ x, y })
    }
  })

  it("it is so only once they are out of the door and have shut it", () => {
    const [before, after] = [states[left - 1], states[left]]
    expect(guestIn(after, room).plan).toBe("goOut")
    expect(roomAt(world, guestIn(after, room).place)).toBe("hallway")
    expect(after.doors[`hallway/${room}`]).toBe(false)
    expect(before.doors[`hallway/${room}`]).toBe(true)
  })

  it("it stays so while they are away, and no other room is touched", () => {
    const [after, last] = [states[left], states.at(-1)!]
    expect(last.litter).toEqual(after.litter)
    expect(last.fixtures).toEqual(after.fixtures)
    for (const other of Object.keys(world.guestRooms))
      if (other !== room && other !== "room-5")
        expect(wrongIn(world, last, other), other).toBeNull()
  })

  it("their bed only wants making, with the linen that it has", () => {
    const { fixtures } = states.at(-1)!
    expect(fixtures[bedOf(world, room)!.id]).toEqual({ done: false, work: 0 })
  })

  it("others take the state", () => {
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })
})

describe("what a guest who goes out leaves on the floor", () => {
  const messes = Array.from({ length: 80 }, (_, seed) => {
    const start = beforeOuting({ seed })
    return until(world, start, isOut(FRONT)).at(-1)!
  })

  it("isn't the same every morning, nor in the same places", () => {
    const seen = messes.map((state) => kindsOut(state, FRONT).join())
    expect(new Set(seen).size).toBeGreaterThan(3)
    const placesOf = (kind: string) =>
      new Set(
        messes.flatMap((state) =>
          litterIn(world, state, FRONT)
            .filter((thing) => thing.kind === kind)
            .map(({ x, y }) => `${x}, ${y}`),
        ),
      )
    // Of all there is, over so many days, and in every place there is
    for (const { kind } of world.rooms[FRONT].litter)
      expect(placesOf(kind).size, kind).toBeGreaterThan(1)
    const { litter } = world.rooms[FRONT]
    const all = new Set(litter.flatMap(({ kind }) => [...placesOf(kind)]))
    const places = litter.flatMap(({ landsAt = [] }) =>
      landsAt.map(({ x, y }) => `${x}, ${y}`),
    )
    expect(all).toEqual(new Set(places))
  })

  it("is more from the second day on, as there is more time for it", () => {
    const { firstDay, later } = CONFIG.makingUp.othersLeft
    // Nobody goes out in a storm: see stormIn.ts.
    const countsOn = (day: number) =>
      Array.from({ length: 20 }, (_, seed) => {
        const start = { ...beforeOuting({ seed, day }), ...NO_TROUBLE }
        const latest = day * DAY + 13 * HOUR
        const left = until(world, start, isOut(FRONT), { latest }).at(-1)!
        // Besides the towels
        return kindsOut(left, FRONT).length - 1
      })
    for (const [day, { from, to }] of [
      [0, firstDay],
      [1, later],
      [2, later],
    ] as const)
      expect(new Set(countsOn(day)), `day ${day}`).toEqual(
        new Set(Array.from({ length: to - from }, (_, i) => from + i)),
      )
    expect(later.from).toBeGreaterThan(firstDay.from)
  })

  it("lies apart, however much of it there is", () => {
    for (const state of messes) {
      const lying = litterIn(world, state, FRONT)
      lying.forEach((one, i) => {
        for (const other of lying.slice(i + 1)) {
          const isApart =
            one.x >= other.x + other.width ||
            other.x >= one.x + one.width ||
            one.y >= other.y + other.height ||
            other.y >= one.y + one.height
          expect(isApart, `${one.id} and ${other.id}`).toBe(true)
        }
      })
    }
  })

  it("isn't left on what already lies there", () => {
    const start = beforeOuting()
    // Room for nothing but the towels: something of another room on every place
    const { litter } = world.rooms[FRONT]
    const [towels] = litter
    const spots = litter.filter(({ kind }) => kind !== "towels")
    const places = spots.flatMap(({ landsAt = [] }) => landsAt)
    const bags = Object.fromEntries(
      places.map(({ x, y }, i) => [`bag-${i}`, { kind: "floor", x, y }]),
    ) as GameState["bags"]
    const after = until(world, { ...start, bags }, isOut(FRONT)).at(-1)!
    expect(kindsOut(after, FRONT)).toEqual([towels.kind])
  })

  it("is only what is put away: what a player has, or put down elsewhere, stays there", () => {
    const things = world.rooms[FRONT].litter
    const { x, y } = world.rooms.lobby.markers.desk
    const start = beforeOuting()
    const litter: GameState["litter"] = {
      ...start.litter,
      [things[0].id]: { kind: "carried", by: "ann" },
      [things[1].id]: { kind: "floor", x, y },
    }
    const after = until(world, { ...start, litter }, isOut(FRONT)).at(-1)!
    expect(isMade(after, FRONT)).toBe(false)
    for (const { id } of things.slice(0, 2))
      expect(after.litter[id]).toEqual(litter[id])
    expect(litterIn(world, after, FRONT).length).toBeGreaterThan(0)
  })
})

describe("a room that two guests have", () => {
  /** As if somebody else slept in there too, who goes out later, or never. */
  const shared = (at: number) => {
    const start = beforeOuting()
    const one = guestIn(start, FRONT)
    const bed = bedOf(world, FRONT)!
    const place = { ...one.place, x: 2 * bed.x + bed.width - one.place.x }
    const other: Guest = { ...one, id: "other", place }
    const outing = { at, lasts: 2 * HOUR }
    return { ...start, guests: [one, { ...other, decided: 0, outing }] }
  }
  const planOf = ({ guests }: GameState, id: string) =>
    guests.find((each) => each.id === id)!.plan

  it("is to make up only once nobody is left in it", () => {
    const start = shared(10 * HOUR)
    const states = until(
      world,
      start,
      (state) => planOf(state, "other") === "out",
    )
    const [first] = start.guests
    const alone = states.filter(
      (state) =>
        planOf(state, first.id) === "out" && planOf(state, "other") === "stay",
    )
    expect(alone.length).toBeGreaterThan(0)
    for (const state of alone) expect(wrongIn(world, state, FRONT)).toBeNull()
    expect(wrongIn(world, states.at(-1)!, FRONT)).toBe("both")
  })
})

describe("the card on the door of a room that nobody has", () => {
  it("asks to make up the one of who has checked out, from when they are out of it", () => {
    const night = fridayNight(world)
    const goer = night.guests.find(
      ({ wasHere, checksOut }) => wasHere && checksOut === 1,
    )!
    const room = goer.room!
    const bed = bedOf(world, room)!
    const start = { ...at(night, DAY + 6 * HOUR), guests: [goer] }
    const states = until(world, start, ({ guests }) => guests.length === 0)
    const seen = new Set<Guest["plan"]>()
    for (const state of states) {
      const [guest] = state.guests
      if (!guest) continue
      const { place, through, plan } = guest
      const card = doorCardOf(world, state, room)
      if (roomAt(world, place) === room) expect(card).not.toBe("make up room")
      // Once they have shut their door
      else if (through?.from !== room) {
        expect(card, plan).toBe("make up room")
        seen.add(plan)
      }
    }
    expect([...seen]).toEqual(["bringKey", "checkOut", "leave"])
    const gone = states.at(-1)!
    expect(doorCardOf(world, gone, room)).toBe("make up room")
    const { fixtures } = gone
    const made = { ...fixtures, [bed.id]: { done: true, work: 0 } }
    const withBed = { ...gone, fixtures: made }
    // Its towels are used too.
    expect(doorCardOf(world, withBed, room)).toBe("make up room")
    const towels = world.rooms[room].litter.find(
      ({ kind }) => kind === "towels",
    )!
    const litter = { ...gone.litter, [towels.id]: { kind: "putAway" } } as const
    expect(doorCardOf(world, { ...withBed, litter }, room)).toBeNull()
  })

  it("asks for the one that a game starts with", () => {
    const game = busyMorning(world, { seed: 1, players: ["ann"] })
    const carded = Object.keys(world.guestRooms).filter(
      (room) => doorCardOf(world, game, room) === "make up room",
    )
    const empty = Object.keys(game.keys).filter(
      (room) => game.keys[room] === "rack",
    )
    expect(carded).toEqual(empty)
  })
})

describe("the card on the door of a guest who goes out", () => {
  const cardIn = (state: GameState) => doorCardOf(world, state, FRONT)
  const bed = bedOf(world, FRONT)!

  it("asks to make up their room from when they have left it so, not before", () => {
    const start = beforeOuting()
    // Nobody made it yesterday.
    const fixtures = { ...start.fixtures, [bed.id]: { done: false, work: 0 } }
    const states = until(world, { ...start, fixtures }, isOut(FRONT))
    const left = states.findIndex(
      (state) => litterIn(world, state, FRONT).length > 0,
    )
    const going = states.findIndex(
      (state) => guestIn(state, FRONT).plan === "goOut",
    )
    expect(left).toBeGreaterThan(going)
    for (const state of states.slice(going, left))
      expect(cardIn(state)).toBeNull()
    for (const state of states.slice(left))
      expect(cardIn(state)).toBe("make up room")
  })

  it("stays until their bin is empty too", () => {
    const away = until(world, beforeOuting(), isOut(FRONT)).at(-1)!
    const done = madeUp(away, FRONT)
    expect(cardIn({ ...done, bins: { ...done.bins, [FRONT]: 1 } })).toBe(
      "make up room",
    )
    expect(cardIn({ ...done, bins: { ...done.bins, [BACK]: 1 } })).toBeNull()
  })

  it("keeps what a player has begun of a bed that wasn't made before", () => {
    const states = until(world, beforeOuting(), isOut(FRONT))
    const left = states.findIndex(
      (state) => litterIn(world, state, FRONT).length > 0,
    )
    const last = states[left - 1]
    const begun = { done: false, work: Math.floor(bed.workSteps / 2) }
    const fixtures = { ...last.fixtures, [bed.id]: begun }
    const next = frozenTick(world, { ...last, fixtures }, {})
    expect(litterIn(world, next, FRONT).length).toBeGreaterThan(0)
    expect(next.fixtures[bed.id].work).toBeGreaterThan(0)
  })

  it("is gone as they are back inside", () => {
    const away = until(world, beforeOuting(), isOut(FRONT)).at(-1)!
    const states = until(world, away, isBackIn([FRONT]))
    for (const state of states) {
      const isInside = roomAt(world, guestIn(state, FRONT).place) === FRONT
      if (isInside) expect(cardIn(state)).not.toBe("make up room")
    }
    expect(cardIn(states[0])).toBe("make up room")
  })

  it.each([
    ["the room", world.rooms[FRONT].markers["bathroom-door"]],
    [
      "its bathroom",
      middleOf(world.rooms[world.guestRooms[FRONT].bathroom!].rail!),
    ],
  ])("waits with all the rest while a player is in %s", (_, place) => {
    const start = { ...beforeOuting(), players: [{ id: "ann", place }] }
    const gone = until(world, start, isOut(FRONT)).at(-1)!
    expect(wrongIn(world, gone, FRONT)).toBeNull()
    expect(cardIn(gone)).toBeNull()
    expect(stateOf(gone, world)).toBe(gone)
    const hall = world.guestRooms[FRONT].hallwayEntrance
    const next = frozenTick(
      world,
      { ...gone, players: [{ id: "ann", place: hall }] },
      {},
    )
    expect(wrongIn(world, next, FRONT)).toBe("both")
    expect(cardIn(next)).toBe("make up room")
    // Once it is made up they can go, and it stays so.
    const done = { ...madeUp(next, FRONT), players: gone.players }
    const later = frozenTick(world, { ...done, players: next.players }, {})
    expect(wrongIn(world, later, FRONT)).toBeNull()
  })

  it("never comes if a player is there until they are back, who think nothing of it", () => {
    const place = world.rooms[FRONT].markers["bathroom-door"]
    const start = { ...beforeOuting(), players: [{ id: "ann", place }] }
    const gone = until(world, start, isOut(FRONT)).at(-1)!
    const back = until(world, gone, isBackIn([FRONT])).at(-1)!
    expect(stayOf(guestIn(back, FRONT))?.reasons).toEqual([])
    const hall = world.guestRooms[FRONT].hallwayEntrance
    const players = [{ id: "ann", place: hall }]
    const next = frozenTick(world, { ...back, players }, {})
    expect(wrongIn(world, next, FRONT)).toBeNull()
    expect(stateOf(next, world)).toBe(next)
  })
})

/** The same room with nothing to do in it, or only some of it. */
const madeUp = (state: GameState, room: string): GameState => ({
  ...state,
  fixtures: { ...state.fixtures, [bedOf(world, room)!.id]: MADE },
  litter: {
    ...state.litter,
    ...Object.fromEntries(
      world.rooms[room].litter.map(({ id }) => [id, { kind: "putAway" }]),
    ),
  },
})
const MADE = { done: true, work: 0 }

describe("a guest who comes back to their room", () => {
  const away = until(world, beforeOuting(), isOut(FRONT)).at(-1)!
  const isBack = (state: GameState) => guestIn(state, FRONT).plan === "stay"
  const { id } = guestIn(away, FRONT)
  const backFrom = (state: GameState) => until(world, state, isBack).at(-1)!
  const { madeUp: pleases, notMadeUp: bothers } = CONFIG.stars
  const before = happinessOf(guestIn(away, FRONT))
  const lineOf = (state: GameState) => guestIn(state, FRONT).says?.line

  it("is pleased if all of it is done, and says so", () => {
    const back = backFrom(madeUp(away, FRONT))
    const guest = guestIn(back, FRONT)
    expect(happinessOf(guest)).toBe(before + pleases)
    expect(pleases).toBeGreaterThan(0)
    expect(stayOf(guest)?.reasons).toContain("madeUp")
    expect(guest.says).toEqual({ line: "findsRoomMadeUp", since: back.step })
    expect(stateOf(back, world)).toBe(back)
  })

  it("is pleased even more if it has bathrobes, but only once it is all done", () => {
    const innOwns = ["bathrobes"] as const
    const back = backFrom({ ...madeUp(away, FRONT), innOwns })
    const guest = guestIn(back, FRONT)
    const { stars } = CONFIG.innShop.bathrobes
    expect(stars).toBeGreaterThan(0)
    expect(happinessOf(guest)).toBe(before + pleases + stars)
    expect(stayOf(guest)?.reasons).toEqual(["madeUp", "bathrobes"])
    expect(stateOf(back, world)).toBe(back)
    const unmade = guestIn(backFrom({ ...away, innOwns }), FRONT)
    expect(happinessOf(unmade)).toBe(before + bothers)
    expect(stayOf(unmade)?.reasons).toEqual(["notMadeUp"])
  })

  it("is bothered if their bed isn't made, whatever else is done", () => {
    const { litter } = madeUp(away, FRONT)
    for (const state of [away, { ...away, litter }]) {
      const back = backFrom(state)
      const guest = guestIn(back, FRONT)
      expect(happinessOf(guest)).toBe(before + bothers)
      expect(bothers).toBeLessThan(0)
      expect(stayOf(guest)?.reasons).toContain("notMadeUp")
      expect(lineOf(back)).toBe("findsRoomNotMadeUp")
      expect(stateOf(back, world)).toBe(back)
    }
  })

  it("minds nothing if their bed is made, but things are about", () => {
    const { fixtures } = madeUp(away, FRONT)
    const inHand = madeUp(away, FRONT)
    const [thing] = world.rooms[FRONT].litter
    const litter = {
      ...inHand.litter,
      [thing.id]: { kind: "carried", by: "ann" } as const,
    }
    for (const state of [
      { ...away, fixtures },
      { ...inHand, litter },
    ]) {
      const back = backFrom(state)
      expect(happinessOf(guestIn(back, FRONT))).toBe(before)
      expect(lineOf(back)).toBeUndefined()
    }
  })

  it("minds nothing either if only their bin isn't empty, whoever's rubbish it is", () => {
    const done = madeUp(away, FRONT)
    const back = backFrom({ ...done, bins: { ...done.bins, [FRONT]: 1 } })
    expect(happinessOf(guestIn(back, FRONT))).toBe(before)
    expect(lineOf(back)).toBeUndefined()
    // Another room's bin is nothing to them.
    const other = backFrom({ ...done, bins: { ...done.bins, [BACK]: 1 } })
    expect(happinessOf(guestIn(other, FRONT))).toBe(before + pleases)
  })

  it("is pleased if one of two players empties it by the step they come back in", () => {
    const { bin } = world.rooms[FRONT]
    const done = madeUp(away, FRONT)
    const place = { x: bin!.x - 1, y: bin!.y + bin!.height / 2 }
    const hall = world.guestRooms[BACK].hallwayEntrance
    const start: GameState = {
      ...{ ...done, bins: { ...done.bins, [FRONT]: 1 } },
      players: [
        { id: "ann", place },
        { id: "bob", place: hall },
      ],
    }
    const states = until(world, start, isBack)
    const isLeft = states.at(-1)!
    expect(guestIn(isLeft, FRONT).madeUp).toBeUndefined()
    /** What becomes of it if Ann empties it so many steps before they are in. */
    const emptied = (early: number) => {
      const from = states.at(-2 - early)!
      const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
      let state = tick(world, from, { ann: press })
      while (!isBack(state)) state = tick(world, state, {})
      return tick(world, state, {})
    }
    for (const early of [0, 1]) {
      const after = emptied(early)
      expect(after.bins[FRONT]).toBe(0)
      expect(Object.keys(after.bags)).toHaveLength(1)
      expect(guestIn(after, FRONT).madeUp).toBe(true)
      expect(stateOf(after, world)).toBe(after)
    }
    // In the step after, it is too late.
    const late = tick(world, isLeft, {
      ann: { ...NO_INPUT, interactPressed: true, interactHeld: true },
    })
    expect(late.bins[FRONT]).toBe(0)
    expect(guestIn(late, FRONT).madeUp).toBeUndefined()
  })

  it("has said it a little later, and goes on with their day", () => {
    const back = backFrom(away)
    const later = until(world, back, (state) => lineOf(state) === undefined)
    const steps = later.at(-1)!.step - back.step
    expect(steps).toBe(lineSteps("findsRoomNotMadeUp", CONFIG))
    const inBed = until(world, back, (state) => isInBed(guestIn(state, FRONT)))
    expect(guestIn(inBed.at(-1)!, FRONT).doing).toBe("reading")
    // An unmade bed keeps nobody from it, and stays as it is.
    expect(isMade(inBed.at(-1)!, FRONT)).toBe(false)
  })

  it("minds it once a stay each way, however often it happens", () => {
    const again = (state: GameState) =>
      until(
        world,
        withGuestIn(at(state, 9 * HOUR), FRONT, {
          decided: 0,
          outing: { at: 9 * HOUR, lasts: 2 * HOUR },
        }),
        isOut(FRONT),
      ).at(-1)!
    const once = backFrom(away)
    const twice = backFrom(again(once))
    expect(happinessOf(guestIn(twice, FRONT))).toBe(before + bothers)
    expect(lineOf(twice)).toBe("findsRoomNotMadeUp")
    const third = backFrom(madeUp(again(twice), FRONT))
    expect(happinessOf(guestIn(third, FRONT))).toBe(before + bothers + pleases)
    const fourth = backFrom(madeUp(again(third), FRONT))
    expect(happinessOf(guestIn(fourth, FRONT))).toBe(before + bothers + pleases)
  })

  it("neither shouts at who is still in there, nor is disturbed", () => {
    const place = world.rooms[FRONT].markers["bathroom-door"]
    const back = until(
      world,
      { ...away, players: [{ id: "ann", place }] },
      (state) => isBack(state) && isInBed(guestIn(state, FRONT)),
    ).at(-1)!
    expect(guestIn(back, FRONT).disturbed).toBeUndefined()
    expect(guestIn(back, FRONT).doing).toBe("reading")
  })

  it("isn't disturbed by who comes out of the bathroom, having hung up the towels", () => {
    const { bathroom } = world.guestRooms[FRONT]
    const inBathroom = middleOf(world.rooms[bathroom!].rail!)
    const inRoom = world.rooms[FRONT].markers["bathroom-door"]
    const start = madeUp(away, FRONT)
    const back = backFrom({
      ...start,
      players: [{ id: "ann", place: inBathroom }],
    })
    expect(roomAt(world, back.players[0].place)).toBe(bathroom)
    const { hallwayEntrance } = world.guestRooms[FRONT]
    /** As if a step took her there. */
    const comingFrom = (place: Place) =>
      guestIn(
        {
          ...back,
          guests: disturbGuests(
            world,
            [{ id: "ann", place }],
            { ...back, players: [{ id: "ann", place: inRoom }] },
            CONFIG,
          ),
        },
        FRONT,
      )
    expect(happinessOf(comingFrom(inBathroom))).toBe(before + pleases)
    expect(comingFrom(inBathroom).disturbed).toBeUndefined()
    // From the hallway it is another matter.
    expect(comingFrom(hallwayEntrance).disturbed).toBe(true)
  })

  it("thinks nothing of a room that somebody else stayed in", () => {
    const guest = guestIn(away, FRONT)
    const { outing: _, ...home } = guest
    void _
    const other: Guest = {
      ...{ ...home, id: "other", plan: "stay", doing: "reading" },
      ...{ place: world.guestRooms[FRONT].guestDestination, busyUntil: DAY },
      // They don't want to get out of it before they are back.
      restless: { ...atEase.restless, at: DAY },
    }
    const state = { ...madeUp(away, FRONT), guests: [guest, other] }
    const isIn = ({ guests }: GameState) =>
      guests.find((each) => each.id === id)!.plan === "stay"
    const back = until(world, state, isIn).at(-1)!
    const after = back.guests.find((each) => each.id === id)!
    expect(stayOf(after)?.reasons).toEqual([])
    expect(happinessOf(after)).toBe(before)
  })
})

describe("the bed of a guest who has come back to it unmade", () => {
  const away = until(world, beforeOuting(), isOut(FRONT)).at(-1)!
  const inBed = until(world, away, (state) => isInBed(guestIn(state, FRONT)))
  const lies = inBed.at(-1)!
  const bed = bedOf(world, FRONT)!
  const beside = { x: bed.x + bed.width + 1, y: bed.y + bed.height / 2 }
  const isJob = (state: GameState) =>
    jobsIn(world, state, FRONT, CONFIG).some(({ id }) => id === bed.id)

  it("can't be made while they lie in it, and can be again once they are up", () => {
    expect(isMade(lies, FRONT)).toBe(false)
    expect(isJob(lies)).toBe(false)
    const player = { id: "ann", place: beside }
    const tidy = { ...lies, ...dusted(world) }
    expect(interactionsOf(world, tidy, player, CONFIG).hold).toBeNull()
    const up = until(
      world,
      withGuestIn(lies, FRONT, { busyUntil: 0 }),
      (state) => guestIn(state, FRONT).doing === "working",
      { latest: 20 * HOUR },
    ).at(-1)!
    expect(isJob(up)).toBe(true)
  })

  it("takes a towel they want, also while they are out", () => {
    const wants = { what: "towel", since: away.step } as const
    const state = withGuestIn(away, FRONT, { wants, calledAt: 0 })
    const players = [{ id: "ann", place: beside }]
    const towels = towelsOf("ann")
    const held = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    let next = frozenTick(world, { ...state, players, towels }, { ann: held })
    next = frozenTick(world, next, { ann: NO_INPUT })
    expect(guestIn(next, FRONT).wants).toBeUndefined()
    expect(next.towels).toEqual({})
    expect(isMade(next, FRONT)).toBe(false)
  })
})

describe("a room to make up", () => {
  it("brings no mouse, though it is the one that did at first", () => {
    const mousy = Object.keys(world.guestRooms).find(
      (room) => world.guestRooms[room].mouse,
    )!
    const { before } = world.guestRooms[mousy].mouse!
    const byDoor = world.guestRooms[before].hallwayEntrance
    const start = beforeOuting({ rooms: [mousy] })
    const guest = guestIn(start, mousy)
    // They stay in, and the one of the other room is out.
    const { outing: _, ...home } = guest
    void _
    const out: Guest = {
      ...{ ...home, id: "other", room: before, plan: "out" },
      ...{ place: world.wayOut!, busyUntil: DAY },
    }
    const { doing: __, ...other } = out
    void __
    const state = (guests: readonly Guest[]): GameState => ({
      ...{ ...start, guests, mice: { [mousy]: "notYet" } },
      players: [{ id: "ann", place: byDoor }],
    })
    const after = (guests: readonly Guest[]) =>
      guestIn(frozenTick(world, state(guests), {}), mousy).doing
    expect(wrongIn(world, state([home]), before)).not.toBeNull()
    expect(after([home])).toMatchObject({ then: "toDoor" })
    expect(after([home, other])).toBe("reading")
    // But a bag that somebody dropped there does, as before.
    const { x, y } = world.guestRooms[before].guestDestination
    const withBag = {
      ...state([home, other]),
      bags: { "bag-1": { kind: "floor", x, y } as const },
    }
    const next = frozenTick(world, withBag, {})
    expect(guestIn(next, mousy).doing).toMatchObject({ then: "toDoor" })
  })

  /** What whoever goes to bed on the first day is told. */
  const reportOn = (state: GameState) => dayReportOf(world, state, 0, CONFIG)

  it("is nothing the report tells of, as its guest pays for it", () => {
    const away = until(world, beforeOuting(), isOut(FRONT)).at(-1)!
    expect(reportOn(away)).toMatchObject({ undone: ["room-5"] })
  })

  /** What the report lists, with these things on the floor of a guest's room. */
  const undoneWith = (change: Partial<GameState>, cameOn = -1) => {
    const away = until(world, beforeOuting(), isOut(FRONT)).at(-1)!
    return reportOn({ ...withGuestIn(away, FRONT, { cameOn }), ...change })
      .undone
  }
  const { x, y } = world.guestRooms[FRONT].guestDestination

  it("is told of for what somebody left in its bathroom", () => {
    const { rail } = world.rooms[world.guestRooms[FRONT].bathroom!]
    const lying = { kind: "floor", ...middleOf(rail!) } as const
    expect(undoneWith({ bags: { "bag-1": lying } })).toContain(FRONT)
    // Their own things they may have left there themselves.
    const { litter } = until(world, beforeOuting(), isOut(FRONT)).at(-1)!
    const own = world.rooms[FRONT].litter.map(({ id }) => [id, lying])
    const theirs = { ...litter, ...Object.fromEntries(own) }
    expect(undoneWith({ litter: theirs })).not.toContain(FRONT)
  })

  it("is told of for what its guest didn't leave there: a bag, a towel from the closet, or another room's thing", () => {
    const { litter } = until(world, beforeOuting(), isOut(FRONT)).at(-1)!
    const [other] = world.rooms["room-5"].litter
    const lying = { kind: "floor", x, y } as const
    expect(undoneWith({})).not.toContain(FRONT)
    expect(undoneWith({ bags: { "bag-1": lying } })).toContain(FRONT)
    expect(undoneWith({ towels: { "towel-1": aTowel(lying) } })).toContain(
      FRONT,
    )
    expect(undoneWith({ litter: { ...litter, [other.id]: lying } })).toContain(
      FRONT,
    )
  })

  it("isn't told of for its bin, unless its guest came today", () => {
    const away = until(world, beforeOuting(), isOut(FRONT)).at(-1)!
    /** The rooms whose bin is all that is left to do, with one thing in this one. */
    const binsLeftWith = (cameOn: number) => {
      const { litter, fixtures, bins } = madeUp(away, FRONT)
      const state = {
        ...{ ...withGuestIn(away, FRONT, { cameOn }), litter, fixtures },
        bins: { ...bins, [FRONT]: 1 },
      }
      return reportOn(state).binsLeft
    }
    expect(binsLeftWith(-1)).toEqual([])
    expect(binsLeftWith(0)).toEqual([FRONT])
  })

  it("is told of all the same if its guest came today, and hasn't been out", () => {
    expect(undoneWith({}, 0)).toContain(FRONT)
  })
})

/** Players at the desk while guests are out, to play on from. */
const whileOut = (rooms: readonly string[], players: readonly string[]) => {
  const start = beforeOuting({ rooms, players, lasts: 4 * HOUR })
  const gone = until(world, start, (state) =>
    rooms.every((room) => isOut(room)(state)),
  ).at(-1)!
  const place = world.rooms.lobby.markers["hallway-door"]
  const story = new Story(players, world)
  story.state = {
    ...{ ...gone, ...NOBODY_COMES },
    players: players.map((id) => ({ id, place })),
  }
  return story
}
/** What came of it for the guest of each room, once all are back. */
const reasonsIn = (state: GameState, rooms: readonly string[]) => {
  const latest = minutesOf(state) + DAY
  const back = until(world, state, isBackIn(rooms), { latest }).at(-1)!
  return rooms.map((room) => stayOf(guestIn(back, room))?.reasons)
}

describe("players who make up the room of who is out", () => {
  it.each([FRONT, BACK])("do it alone in %s, in good time", (room) => {
    const story = whileOut([room], ["ann"])
    expect(wrongIn(world, story.state, room)).toBe("both")
    story.play({ ann: (me) => me.makeUp(room) })
    expect(wrongIn(world, story.state, room)).toBeNull()
    expect(reasonsIn(story.state, [room])).toEqual([["madeUp"]])
  })

  it("share one room", () => {
    const story = whileOut([FRONT], ["ann", "bob"])
    story.play({
      ann: (me) => me.makeBed(FRONT),
      *bob(me) {
        yield* me.putAwayAllOf(FRONT)
        yield* me.emptyBin(FRONT)
      },
    })
    expect(reasonsIn(story.state, [FRONT])).toEqual([["madeUp"]])
  })

  it("take a room each, or do only one of them", () => {
    const rooms = [FRONT, BACK]
    const both = whileOut(rooms, ["ann", "bob"])
    both.play({
      ann: (me) => me.makeUp(FRONT),
      bob: (me) => me.makeUp(BACK),
    })
    expect(reasonsIn(both.state, rooms)).toEqual([["madeUp"], ["madeUp"]])
    const one = whileOut(rooms, ["ann", "bob"])
    one.play({ bob: (me) => me.makeUp(BACK) })
    expect(reasonsIn(one.state, rooms)).toEqual([["notMadeUp"], ["madeUp"]])
  })

  it("do it again the next day, for the same guest", () => {
    const story = whileOut([FRONT], ["ann"])
    story.play({ ann: (me) => me.makeUp(FRONT) })
    const back = until(world, story.state, isBackIn([FRONT])).at(-1)!
    const outing = { at: DAY + 9 * HOUR, lasts: 4 * HOUR }
    const change = {
      doing: "reading",
      busyUntil: 2 * DAY,
      ...awakeSince(DAY + 8 * HOUR),
      decided: 1,
      outing,
    } as const
    const place = world.rooms.lobby.markers["hallway-door"]
    const players = [{ id: "ann", place }]
    const next = at(
      withGuestIn(
        {
          ...{ ...back, players },
          troubles: { ...NO_TROUBLE.troubles, day: 1 },
          guests: back.guests.map(outOfBed),
        },
        ...([FRONT, change] as const),
      ),
      DAY + 9 * HOUR - 1,
    )
    expect(wrongIn(world, next, FRONT)).toBeNull()
    const latest = 2 * DAY
    const gone = until(world, next, isOut(FRONT), { latest }).at(-1)!
    expect(wrongIn(world, gone, FRONT)).toBe("both")
    story.state = { ...gone, players }
    story.play({ ann: (me) => me.makeUp(FRONT) })
    expect(reasonsIn(story.state, [FRONT])).toEqual([["madeUp"]])
  })

  it("can save it with a thing in hand, and go on", () => {
    const story = whileOut([FRONT], ["ann"])
    story.play({
      *ann(me) {
        yield* me.makeBed(FRONT)
        yield* me.putAwayNext(FRONT)
      },
    })
    expect(carriedBy(story.state, "ann")).toBeDefined()
    const read = readSave(writeSave(story.state))
    if (!read.ok) throw new Error("It can't be read")
    expect(read.state).toEqual(story.state)
    story.state = read.state
    story.play({
      *ann(me) {
        yield* me.putAwayAllOf(FRONT)
        yield* me.emptyBin(FRONT)
      },
    })
    expect(reasonsIn(story.state, [FRONT])).toEqual([["madeUp"]])
  })

  it("leave what they have in hand to their friend if they are gone", () => {
    const story = whileOut([FRONT], ["ann", "bob"])
    story.play({
      *ann(me) {
        yield* me.putAwayNext(FRONT)
        yield { ...NO_INPUT, away: "forGood" }
      },
    })
    expect(carriedBy(story.state, "ann")).toBeUndefined()
    expect(wrongIn(world, story.state, FRONT)).toBe("both")
    story.play({ bob: (me) => me.makeUp(FRONT) })
    expect(reasonsIn(story.state, [FRONT])).toEqual([["madeUp"]])
  })
})

/* Three days in the real inn, whose guests check out on the last. */
describe.each([1, 2, 3])(
  "days on which nobody makes up a room, seed %i",
  (seed) => {
    const alone = withoutSally(world)
    const game = busyMorning(world, { seed, players: ["ann"] })
    const start: GameState = {
      ...{ ...game, ...NO_TROUBLE, mud: [], mice: { "room-3": "gone" } },
      // No roof leaks on their beds.
      ...NO_TROUBLE,
      guests: game.guests
        .filter(({ wasHere }) => wasHere)
        .map((guest) => ({
          ...{ ...guest, checksOut: 3 },
          alarm: guest.alarm! + (3 - guest.checksOut) * DAY,
        })),
    }
    const states = until(
      alone,
      start,
      (state) => minutesOf(state) >= 3 * DAY + CONFIG.newDay,
      { latest: 4 * DAY, config: QUIET_DAYS },
    )
    const changesOf = (room: string) =>
      states.filter(
        (state, i) =>
          i > 0 &&
          guestIn(state, room).plan !== guestIn(states[i - 1], room).plan,
      )

    it("leaves nobody stuck, and every room of who went out to make up", () => {
      let trips = 0
      for (const { room } of start.guests) {
        // In between they may come down to the lobby: see sitting.test.ts.
        const plans = changesOf(room!)
          .map((state) => guestIn(state, room!))
          .filter((guest) => !isDownstairs(guest))
          .map(({ plan }) => plan)
          .filter((plan, i, all) => plan !== (all[i - 1] ?? "stay"))
        const [out, ...others] = ["goOut", "out", "comeBack", "stay"]
        plans.forEach((plan, i) => expect(plan).toBe([out, ...others][i % 4]))
        expect(plans.length % 4).toBe(0)
        trips += plans.length / 4
        const last = states.at(-1)!
        // Who only goes out in the evening leaves nothing to do, and who works in
        // the lobby does without going out.
        const { purpose, worksHere } = guestIn(last, room!)
        const isLeft =
          (plans.length > 0 || worksHere === true) && purpose !== "party"
        expect(isMade(last, room!)).toBe(!isLeft)
        expect(guestIn(last, room!).notMadeUp).toBe(isLeft || undefined)
        expect(isAsleep(guestIn(last, room!))).toBe(true)
      }
      expect(trips).toBeGreaterThan(3)
    })

    it("has all of them check out on their day, from rooms as they are", () => {
      const last = states.at(-1)!
      const gone = until(alone, last, ({ guests }) => guests.length === 0, {
        ...{ latest: 4 * DAY, config: QUIET_DAYS },
      }).at(-1)!
      for (const { room } of start.guests) {
        expect(gone.keys[room!]).toBe("rack")
        expect(isMade(gone, room!)).toBe(false)
        // Their towels are to be changed with their bed: see linen.test.ts.
        const others = kindsOut(last, room!).filter((kind) => kind !== "towels")
        expect(kindsOut(gone, room!)).toEqual(["towels", ...others])
      }
    })

    it("makes states that others take", () => {
      for (const each of states.filter((_, i) => i % 500 === 0)) {
        const state = drawnToday(each)
        expect(stateOf(state, world)).toBe(state)
      }
    })
  },
)
