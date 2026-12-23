import { describe, expect, it } from "vitest"
import { bedOf } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isInDoorway, pressDoor } from "@/src/sim/doors"
import { isFullyClean } from "@/src/sim/faults"
import { hasSheets, strippedIn, withLinenUsed } from "@/src/sim/linen"
import { carriedBy } from "@/src/sim/litter"
import { SALLY } from "@/src/sim/housework"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isInStreet, middleOf, roomAt } from "@/src/sim/world"
import { isStuckIn } from "@/src/sim/walking"
import { strewSome } from "@/src/sim/strewing"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR, minutesOf, NOBODY_COMES } from "./saturday"

const { firstDay, comes, goes, speed } = CONFIG.maid

/** The inn with nobody staying in it and nothing to do, at so many minutes of a day. */
const emptyInn = (day: number, minute: number, seed = 1): GameState => {
  const game = createGame(world, { seed, players: ["ann"] })
  const empty: GameState = {
    ...{ ...game, guests: [], mud: [], ...NOBODY_COMES },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    leaks: Object.fromEntries(
      Object.keys(game.leaks).map((room) => [room, "fixed"]),
    ),
    fixtures: Object.fromEntries(
      Object.keys(game.fixtures).map((id) => [id, { done: true, work: 0 }]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    bins: Object.fromEntries(Object.keys(game.bins).map((id) => [id, 0])),
  }
  return at(empty, day * DAY + minute)
}

/** Every state from one until so many minutes of the clock. */
const playUntil = (start: GameState, minutes: number) => {
  const states = [start]
  while (minutesOf(states.at(-1)!) < minutes)
    states.push(tick(world, states.at(-1)!, {}))
  return states
}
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

/** The same with these rooms as guests leave them for good. */
const withMess = (state: GameState, rooms: readonly string[]) =>
  rooms.reduce((dirty, room) => {
    const used = withLinenUsed(world, dirty, room)
    const { later } = CONFIG.makingUp.othersLeft
    const strewn = strewSome(world, used, room, later.from, CONFIG)
    return { ...strewn, bins: { ...strewn.bins, [room]: 1 } }
  }, state)

/** And with all on the floor that can lie there, and the bin full. */
const withAllLying = (state: GameState, rooms: readonly string[]) =>
  rooms.reduce((dirty, room) => {
    const { bathroom } = world.guestRooms[room]
    const things = [room, bathroom!].flatMap((each) =>
      world.rooms[each].litter.map(
        ({ id, x, y }) => [id, { kind: "floor", x, y }] as const,
      ),
    )
    const litter = { ...dirty.litter, ...Object.fromEntries(things) }
    const bins = { ...dirty.bins, [room]: CONFIG.binHolds }
    return withLinenUsed(world, { ...dirty, litter, bins }, room)
  }, state)

const start = firstDay * DAY + 9 * HOUR
/** Every state of a day on which these rooms are to be made up. */
const dayWith = (rooms: readonly string[], seed = 1, mess = withMess) =>
  playUntil(
    mess(emptyInn(firstDay, 9 * HOUR, seed), rooms),
    // The day after begins later.
    firstDay * DAY + 27 * HOUR,
  )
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
    expect({ ...last.bags, ...last.linen }).toEqual({})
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

  it("is given up as its guest comes back, with nothing kept in hand", () => {
    const [room] = ROOMS
    const states = dayWith([room])
    const busy = states.find((state) => hasSheets(state, SALLY))!
    const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
    const back: GameState = {
      ...busy,
      guests: [
        {
          ...{ ...guest, room, plan: "stay", doing: "standsBy", wet: false },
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
    // So a player can go on with it.
    expect(Object.values(after.linen)).toMatchObject([
      { kind: "floor", is: "clean" },
    ])
  })

  it("isn't begun while a guest stays there", () => {
    const [room] = ROOMS
    const morning = emptyInn(firstDay, 9 * HOUR)
    const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
    const inside: GameState = {
      ...withMess(morning, [room]),
      guests: [
        {
          ...{ ...guest, room, plan: "stay", doing: "standsBy", wet: false },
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
