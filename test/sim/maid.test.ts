import { describe, expect, it } from "vitest"
import { bedOf } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isInDoorway, pressDoor } from "@/src/sim/doors"
import { isFullyClean } from "@/src/sim/faults"
import { hasSheets, strippedIn } from "@/src/sim/linen"
import { carriedBy } from "@/src/sim/litter"
import { isGuestIn, SALLY } from "@/src/sim/housework"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isInStreet, middleOf, roomAt } from "@/src/sim/world"
import { isStuckIn } from "@/src/sim/walking"
import { SERVED } from "../ending"
import { NEVER } from "./downstairs"
import { frozenTick } from "./frozen"
import { DAY, HOUR, minutesOf } from "./saturday"
import {
  dayWith,
  emptyInn,
  playUntil,
  withAllLying,
  withMess,
} from "./sallysDay"
import { asleepSince, atEase, awakeSince, onlyResting, outOfBed } from "./tired"
import { isSaidBy } from "@/src/sim/speech"

const { firstDay, comes, goes, speed } = CONFIG.maid

const timeOf = (state: GameState) => minutesOf(state) % MINUTES_PER_DAY
/** Where she is, or comes in, while she isn't there. */
const placeOfHers = ({ maid }: GameState) => maid.here?.place ?? world.wayOut!
const isHere = ({ maid }: GameState) => maid.here !== undefined

const seeds = [1, 2, 3, 4]

describe("Sally", () => {
  it("doesn't come on the first day", () => {
    const states = playUntil(emptyInn(firstDay - 1, 9 * HOUR), 17 * HOUR)
    expect(states.some(isHere)).toBe(false)
  })

  const days = seeds.map((seed) =>
    playUntil(emptyInn(firstDay, 9 * HOUR, seed), firstDay * DAY + 17 * HOUR),
  )

  it("comes in late and leaves early on each day after it", () => {
    for (const states of days) {
      const there = states.filter(isHere)
      const [first, last] = [there[0], there.at(-1)!]
      expect(timeOf(first)).toBeGreaterThanOrEqual(comes.from)
      expect(timeOf(first)).toBeLessThan(comes.to + 1)
      expect(timeOf(last)).toBeGreaterThanOrEqual(goes.from)
      // With the time it takes her to the end of the street
      expect(timeOf(last)).toBeLessThan(goes.to + 30)
      expect(isHere(states.at(-1)!)).toBe(false)
    }
    // She is due at 9, and to stay until 4.
    expect(comes.from).toBeGreaterThan(9 * HOUR)
    expect(goes.to).toBeLessThan(16 * HOUR)
  })

  it("doesn't come at the same time every day", () => {
    const times = days.map((states) => timeOf(states.find(isHere)!))
    expect(new Set(times).size).toBeGreaterThan(1)
  })

  it("comes from the end of the street and goes off there", () => {
    const there = days[0].filter(isHere)
    for (const { maid } of [there[0], there.at(-1)!]) {
      const { x, y } = maid.here!.place
      expect(Math.abs(x - world.wayOut!.x)).toBeLessThanOrEqual(speed)
      expect(Math.abs(y - world.wayOut!.y)).toBeLessThanOrEqual(speed)
    }
  })

  it("walks half as fast as a player", () => {
    expect(speed).toBe(CONFIG.playerSpeed / 2)
    const there = days[0].filter(isHere)
    const far = there.slice(1).map(({ maid }, i) => {
      const [now, was] = [maid.here!.place, there[i].maid.here!.place]
      return Math.hypot(now.x - was.x, now.y - was.y)
    })
    expect(Math.max(...far)).toBeGreaterThan(speed - 2)
    expect(Math.max(...far)).toBeLessThan(speed + 2)
  })

  it("stands out front while there is nothing to do", () => {
    const noon = days[0].find((state) => timeOf(state) >= 12 * HOUR)!
    expect(noon.maid.here!.place).toEqual(world.smokingSpot)
    expect(isInStreet(world, world.smokingSpot!)).toBe(true)
  })

  it("changes nothing else that is drawn", () => {
    const start = emptyInn(firstDay, 9 * HOUR)
    expect(days[0].at(-1)!.random).toBe(start.random)
  })

  it("has a state that others take, and writes to none", () => {
    for (const state of days[0]) expect(stateOf(state, world)).toBe(state)
    const there = days[0].find(isHere)!
    expect(frozenTick(world, there).maid).toEqual(tick(world, there, {}).maid)
  })

  it("has no door shut on her", () => {
    const hall = world.rooms.lobby.doors.find(
      ({ to }) => to.room === "hallway",
    )!
    const [door, place] = [hall.id, middleOf(hall.doorway!)]
    const noon = days[0].find((state) => timeOf(state) >= 12 * HOUR)!
    const inIt: GameState = {
      ...{ ...noon, doors: { ...noon.doors, [door]: true } },
      maid: { ...noon.maid, here: { place } },
    }
    expect(["lobby", "hallway"]).toContain(roomAt(world, place))
    expect(isInDoorway(hall, inIt, CONFIG)).toBe(true)
    const tap = { kind: "door", door, opens: false } as const
    expect(pressDoor(world, inIt, tap, CONFIG)[door]).toBe(true)
  })
})

const ROOMS = Object.keys(world.guestRooms)

const start = firstDay * DAY + 9 * HOUR
const isClean = (state: GameState, room: string) =>
  isFullyClean(world, state, room)

describe("turning over a room", () => {
  it.each(ROOMS)("does all of it, by herself: %s", (room) => {
    const states = dayWith([room], 1, withAllLying)
    expect(isClean(states[0], room)).toBe(false)
    const last = states.at(-1)!
    expect(isClean(last, room)).toBe(true)
    expect(isHere(last)).toBe(false)
    // Nothing is left over anywhere.
    expect({ ...last.bags, ...last.linen, ...last.towels }).toEqual({})
    for (const state of states)
      expect(isStuckIn(world, state.doors, placeOfHers(state), CONFIG)).toBe(
        false,
      )
  })

  it("lets her leave early, also with all rooms to do", () => {
    for (const seed of seeds) {
      const last = dayWith(ROOMS, seed).findLast(isHere)!
      // She is meant to stay until 4.
      expect(timeOf(last)).toBeLessThan(16 * HOUR)
    }
  })

  it("shuts every door behind her", () => {
    for (const seed of seeds) {
      const [first, ...states] = dayWith(ROOMS, seed)
      const opened = states.filter(({ doors }) =>
        Object.values(doors).includes(true),
      )
      expect(opened.length).toBeGreaterThan(0)
      expect(states.at(-1)!.doors).toEqual(first.doors)
    }
  })

  it("is done in one or two rooms a day", () => {
    for (const seed of seeds) {
      const last = dayWith(ROOMS, seed).at(-1)!
      const done = ROOMS.filter((room) => isClean(last, room)).length
      expect([1, 2]).toContain(done)
    }
  })

  it("takes her to the bin less often once the inn has bigger ones", () => {
    const [room] = ROOMS
    const bagsOutOf = (innOwns: GameState["innOwns"]) => {
      const [first] = dayWith([room], 1, withAllLying)
      const states = playUntil({ ...first, innOwns }, start + 18 * HOUR)
      expect(isClean(states.at(-1)!, room)).toBe(true)
      return states.filter(
        ({ bins }, i) => bins[room] === 0 && states[i - 1]?.bins[room] > 0,
      ).length
    }
    expect(bagsOutOf(["biggerBins"])).toBeLessThan(bagsOutOf([]))
  })

  it("is given up as its guest comes back, with nothing kept in hand", () => {
    const [room] = ROOMS
    const states = dayWith([room])
    const busy = states.find((state) => hasSheets(state, SALLY))!
    const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
    const back: GameState = {
      ...busy,
      guests: [
        {
          ...{ ...guest, room, plan: "stay", doing: "toBed", wet: false },
          place: world.guestRooms[room].guestDestination,
          checksOut: firstDay + 1,
        },
      ],
      keys: { ...busy.keys, [room]: { kind: "guest", id: guest.id } },
    }
    const after = playUntil(back, minutesOf(back) + 30).at(-1)!
    expect(after.maid.here?.room).toBeUndefined()
    expect(carriedBy(after, SALLY)).toBeUndefined()
    expect(strippedIn(world, after, room)).toHaveLength(1)
    // The sheets are back on the shelf, so a player can go on with it.
    expect(after.linen).toEqual({})
    expect(after.laundry.sheets).toBe(states[0].laundry.sheets)
  })

  it("isn't begun while a guest stays there", () => {
    const [room] = ROOMS
    const morning = emptyInn(firstDay, 9 * HOUR)
    const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
    const inside: GameState = {
      ...withMess(morning, [room]),
      guests: [
        {
          ...{ ...guest, room, plan: "stay", doing: "toBed", wet: false },
          place: world.guestRooms[room].guestDestination,
          checksOut: firstDay + 1,
        },
      ],
      keys: { ...morning.keys, [room]: { kind: "guest", id: guest.id } },
    }
    const states = playUntil(inside, start + 3 * HOUR)
    expect(states.some(isHere)).toBe(true)
    expect(states.some(({ maid }) => maid.here?.room)).toBe(false)
  })

  it("takes her longer than it takes a player", () => {
    const [room] = ROOMS
    const bed = bedOf(world, room)!
    const states = dayWith([room])
    const makes = states.filter(({ maid }) => maid.here?.busy?.id === bed.id)
    expect(makes.length).toBeGreaterThan(2 * bed.workSteps)
  })
})

describe("the laundry", () => {
  const [ROOM] = ROOMS
  const closet = Object.keys(world.rooms).find((room) =>
    world.rooms[room].furniture.some(({ kind }) => kind === "washer"),
  )!
  /** So many sheets and towels as there are in the closet, wherever they are there. */
  const stockOf = ({ laundry, linen, towels }: GameState) => {
    const loads = [laundry.washer, laundry.dryer]
    const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0)
    return {
      sheets:
        laundry.sheets +
        sum(loads.map((load) => load?.sheets ?? 0)) +
        Object.keys(linen).length,
      towels:
        laundry.towels +
        sum(loads.map((load) => load?.towels ?? 0)) +
        sum(Object.values(towels).map(({ count }) => count)),
    }
  }
  /** A day on which a room is to be done, with this in the closet. */
  const dayFrom = (laundry: Partial<GameState["laundry"]>, rooms = [ROOM]) =>
    dayWith(rooms, 1, (state, each) => {
      const dirty = withMess(state, each)
      return { ...dirty, laundry: { ...dirty.laundry, ...laundry } }
    })
  const DONE = { sheets: 1, towels: 1, until: 0 }
  const NONE = { sheets: 0, towels: 0 }

  it("has her put what she takes from a room in the washer, all at once", () => {
    const states = dayFrom({})
    const washes = states.find(({ laundry }) => laundry.washer)!
    expect(washes.laundry.washer).toMatchObject({ sheets: 1, towels: 1 })
    expect(stockOf(states.at(-1)!)).toEqual(stockOf(states[0]))
  })

  it.each(["washer", "dryer"] as const)(
    "has her use what is done in the %s, with none on the shelves",
    (machine) => {
      const states = dayFrom({ ...NONE, [machine]: DONE })
      expect(states.some((state) => isClean(state, ROOM))).toBe(true)
    },
  )

  it("has her leave it by a washer that runs, for later", () => {
    const until = firstDay * DAY + 24 * HOUR
    const states = dayFrom({ washer: { sheets: 1, towels: 0, until } })
    const last = states.at(-1)!
    expect(isClean(last, ROOM)).toBe(true)
    const left = [...Object.values(last.linen), ...Object.values(last.towels)]
    expect(left).toHaveLength(2)
    for (const at of left) {
      expect(at).toMatchObject({ kind: "floor", is: "used" })
      if (at.kind === "floor") expect(roomAt(world, at)).toBe(closet)
    }
  })

  it("has her see to it with no room to do, until it is on the shelves", () => {
    const states = dayFrom({ ...NONE, washer: DONE }, [])
    const { laundry, linen, towels } = states.at(-1)!
    expect(laundry).toMatchObject({ sheets: 1, towels: 1 })
    expect([laundry.washer, laundry.dryer]).toEqual([null, null])
    expect({ ...linen, ...towels }).toEqual({})
  })
})

describe("mud", () => {
  const patch = (room: string) => {
    const { x, y } = middleOf(world.rooms[room].floors[0])
    return { ...CONFIG.mudPatch, id: `mud-${room}`, x, y, work: 0 }
  }
  const mud = [patch("lobby"), patch("hallway")]

  it("is mopped up when there is no room to do", () => {
    const states = playUntil(
      { ...emptyInn(firstDay, 9 * HOUR), mud },
      firstDay * DAY + 17 * HOUR,
    )
    expect(states.at(-1)!.mud).toEqual([])
  })

  it("waits for the rooms", () => {
    const states = dayWith(["room-1"], 1, (state, rooms) => ({
      ...{ ...withMess(state, rooms), mud },
    }))
    const firstDone = states.findIndex((state) => isClean(state, "room-1"))
    expect(states[firstDone].mud).toEqual(mud)
  })
})

describe("mud in a guest room", () => {
  const [room] = Object.keys(world.guestRooms)
  const { guestDestination } = world.guestRooms[room]
  const patch = {
    ...{ ...CONFIG.mudPatch, id: "mud-in-room", work: 0 },
    ...guestDestination,
  }
  const elsewhere = { ...patch, id: "mud-in-lobby", ...world.desk }
  const morning = emptyInn(firstDay, 9 * HOUR)
  const noon = firstDay * DAY + 12 * HOUR
  const [walkIn] = createGame(world, { seed: 1, players: ["ann"] }).guests
  /** Somebody who stays there for days, and has no plans for this one. */
  const guest: Guest = {
    ...onlyResting(outOfBed(walkIn)),
    ...{ ...atEase, ...awakeSince(minutesOf(morning)), decided: firstDay },
    ...{ room, plan: "stay", doing: "reading", place: guestDestination },
    ...{ wet: false, waited: 0, checksOut: firstDay + 3 },
  }
  const away = {
    ...{ plan: "out", doing: undefined, place: world.wayOut! },
    busyUntil: firstDay * DAY + 18 * HOUR,
  } as const satisfies Partial<Guest>
  /** Every state until then, in none of which anybody wants to get out of their room. */
  const playOn = (start: GameState, minutes: number) => {
    const states = [start]
    while (minutesOf(states.at(-1)!) < minutes)
      states.push(tick(world, states.at(-1)!, {}, NEVER))
    return states
  }
  /** The inn with them in it, as it goes on from there. */
  const withGuest = (state: GameState, change: Partial<Guest> = {}) => {
    const guests = [
      JSON.parse(JSON.stringify({ ...guest, ...change })) as Guest,
    ]
    const keys = { ...state.keys, [room]: { kind: "guest", id: guest.id } }
    const next = { ...state, guests, keys } as GameState
    expect(stateOf(next, world)).toBe(next)
    return next
  }
  const isThere = ({ mud }: GameState, id = patch.id) =>
    mud.some((each) => each.id === id)
  const hallway = roomAt(world, world.guestRooms[room].hallwayEntrance)
  const isIn = ({ maid }: GameState, where = room) =>
    maid.here !== undefined && roomAt(world, maid.here.place) === where

  it.each<[string, Partial<Guest>]>([
    ["awake", {}],
    ["asleep", asleepSince(minutesOf(morning))],
  ])("waits while its guest is in, %s, and other mud doesn't", (_, change) => {
    const mud = [patch, elsewhere]
    const states = playOn(withGuest({ ...morning, mud }, change), noon)
    expect(states.every((state) => isGuestIn(world, state, room))).toBe(true)
    expect(states.some((state) => isIn(state))).toBe(false)
    expect(isThere(states.at(-1)!)).toBe(true)
    expect(isThere(states.at(-1)!, elsewhere.id)).toBe(false)
  })

  const whileOut = playOn(withGuest({ ...morning, mud: [patch] }, away), noon)

  it("is mopped while its guest is out", () => {
    expect(isThere(whileOut.at(-1)!)).toBe(false)
  })

  it.each<[string, (state: GameState) => boolean]>([
    ["on her way", (state) => isIn(state, hallway)],
    ["mopping it", ({ maid }) => maid.here?.busy?.id === patch.id],
  ])(
    "is left as its guest comes back with her %s, and done once they are out",
    (_, isNow) => {
      const now = whileOut.find(isNow)!
      const back = { ...now, mud: [...now.mud, elsewhere] }
      const later = playOn(withGuest(back), minutesOf(now) + HOUR).slice(1)
      // She has earned a cigarette if she was in there, as with a room to make up.
      const smokes = later.findIndex(({ maid }) => maid.here?.smokes)
      const mops = later.findIndex(({ maid }) => maid.here?.busy)
      const wasIn = isIn(now)
      expect(smokes >= 0 && (mops < 0 || smokes < mops)).toBe(wasIn)
      const last = later.at(-1)!
      expect(isIn(last)).toBe(false)
      expect(isThere(last)).toBe(true)
      const gone = playOn(withGuest(last, away), noon + 2 * HOUR)
      expect(isThere(gone.at(-1)!)).toBe(false)
    },
  )
})

describe("smoking", () => {
  const isSmoking = ({ maid }: GameState) =>
    typeof maid.here?.smokes === "number"
  const states = dayWith(["room-1"])

  it("is what she does out front after each room, unless it is time to go", () => {
    const after = seeds.flatMap((seed) => {
      const day = dayWith(["room-1"], seed)
      const { shift } = day.find(isHere)!.maid
      const done = day.findIndex((state) => isClean(state, "room-1"))
      const next = day
        .slice(done)
        .find((state) => isSmoking(state) || minutesOf(state) >= shift!.until)!
      return isSmoking(next) ? [next] : []
    })
    expect(after.length).toBeGreaterThan(0)
    for (const { maid } of after)
      expect(maid.here!.place).toEqual(world.smokingSpot)
  })

  it("takes a good while each time", () => {
    const { from } = CONFIG.maid.smokes
    const begins = states.findIndex(isSmoking)
    const ends = states.findIndex((state, i) => i > begins && !isSmoking(state))
    expect(minutesOf(states[ends]) - minutesOf(states[begins])).toBeGreaterThan(
      from - 2,
    )
  })

  it("is also done in the middle of a room now and then", () => {
    const isInMiddle = (state: GameState) =>
      isSmoking(state) && state.maid.here!.room !== undefined
    const days = seeds.map((seed) => dayWith(ROOMS, seed))
    expect(days.some((each) => each.some(isInMiddle))).toBe(true)
    // Never with something in hand
    for (const state of days.flat().filter(isSmoking))
      expect(carriedBy(state, SALLY)).toBeUndefined()
  })
})

it("can be saved at any step of her work", () => {
  const states = dayWith(["room-1"]).filter((_, i) => i % 5 === 0)
  for (const state of states) expect(stateOf(state, world)).toBe(state)
  const busy = states.find(({ maid }) => maid.here?.busy)!
  expect(frozenTick(world, busy).maid).toEqual(tick(world, busy, {}).maid)
})

describe("the lobby after a night with children in it", () => {
  const { visit } = SERVED
  const LOBBY = roomAt(world, world.desk)
  /** From just before that day until she has been in the lobby for a while. */
  const dayFrom = (start: GameState) => {
    const night = playUntil(start, DAY + CONFIG.newDay + 1)
    const { step } = night.at(-1)!
    const late = {
      ...night.at(-1)!,
      step: step + (5 * CONFIG.stepsPerDay) / 24,
    }
    return playUntil(late, DAY + 12 * HOUR)
  }
  const start = { ...emptyInn(1, CONFIG.newDay - 1), visit }
  const line = "whatDidIMiss"
  const saysIt = ({ maid }: GameState) => maid.here?.says?.line === line

  it("has her stop and look at it as she comes in, once", () => {
    const states = dayFrom(start)
    const [first] = states.filter(saysIt)
    expect(roomAt(world, first.maid.here!.place)).toBe(LOBBY)
    const says = first.maid.here!.says!
    const during = states.filter(
      (state) =>
        saysIt(state) &&
        state.step >= says.since &&
        !isSaidBy(says, state.step, CONFIG),
    )
    expect(during.length).toBeGreaterThan(CONFIG.stepsPerSecond)
    for (const { maid } of during)
      expect(maid.here!.place).toEqual(first.maid.here!.place)
    // And then she gets on with it.
    const after = states.slice(states.lastIndexOf(during.at(-1)!) + 1)
    const { place } = first.maid.here!
    expect(after.some(({ maid }) => maid.here?.place.x !== place.x)).toBe(true)
    const all = states.flatMap((state) =>
      saysIt(state) ? [state.maid.here!.says!.since] : [],
    )
    expect(new Set(all).size).toBe(1)
  })

  it("says nothing of it to who has cleaned up, or had none", () => {
    const { visit: _, ...none } = start
    void _
    expect(dayFrom({ ...none, visit: null }).some(saysIt)).toBe(false)
  })
})
