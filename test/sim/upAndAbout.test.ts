import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep, isAtDesk, isInBed, isOffFeet } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { minutesAt, playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { bedtimeOf } from "@/src/sim/meters"
import { isWithin } from "@/src/sim/reach"
import { innPlan } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt, type World } from "@/src/sim/world"
import { calmInn } from "../calmInn"
import { isInBedOf } from "../places"
import { asleepUntil } from "./tired"
import { buildWorld } from "@/src/sim/buildWorld"
import { busyMorning } from "./busyMorning"

/** Without seats in the lobby, so that everybody spends the day in their room. */
const innWorld: World = { ...calmInn, seats: [] }

const HOUR = 60
const ROOMS = Object.keys(innWorld.guestRooms)
const ROOM = "room-3"

const newGame = (world: World, seed = 1): GameState => ({
  ...busyMorning(world, { seed, players: ["ann", "bob"] }),
})
const minutesOf = (state: GameState) => minutesAt(playStepAt(state), CONFIG)
const at = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.playFrom! + stepsIn(minutes - CONFIG.startMinute, CONFIG),
})
const guestsIn = ({ guests }: GameState, room: string) =>
  guests.filter((guest) => guest.room === room)
const guestIn = (state: GameState, room: string) => guestsIn(state, room)[0]

/** Every state from this one to the first of which this is so. */
const statesUntil = (
  world: World,
  start: GameState,
  isSo: (state: GameState) => boolean,
  most = stepsIn(5 * HOUR, CONFIG),
) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    expect(states.length).toBeLessThan(most)
    states.push(tick(world, states.at(-1)!, {}))
  }
  return states
}

/**
 * Someone who has slept in this room, just before they wake at 8 AM. They stay
 * for longer than the tests go on, and never go out, as they have been for their walk.
 */
const beforeWaking = (world: World, room: string, seed = 1): GameState => {
  const game = newGame(world, seed)
  const night = asleepUntil(8 * HOUR)
  const staysIn = { decided: 0, walked: true, checksOut: 9 } as const
  const bed = world.rooms[room].fixtures.find(({ type }) => type === "bed")!
  const guests = game.guests.map((guest): Guest => {
    if (guest.room === room) return { ...guest, ...night, ...staysIn }
    if (guest.wasHere || guestsIn(game, room).length > 0) return guest
    // The walk-in, for the room that nobody has
    const place = {
      x: bed.x + bed.width / 4,
      y: bed.y + bed.height / 2,
    }
    const slept = { plan: "stay", waited: 0 } as const
    return { ...guest, ...slept, room, place, ...night, ...staysIn }
  })
  return at({ ...game, guests }, 8 * HOUR - 1)
}
const isWorking = (room: string) => (state: GameState) =>
  guestsIn(state, room).some(({ doing }) => doing === "working")
const isReading = (room: string) => (state: GameState) =>
  guestIn(state, room).doing === "reading"

/** No step on their feet is a jump, and none is in anything solid. */
const expectToWalk = (world: World, states: readonly GameState[], id: string) =>
  states.slice(1).forEach((state, i) => {
    const [was, is] = [states[i], state].map(({ guests }) =>
      guests.find((guest) => guest.id === id)!,
    )
    if (isOffFeet(is)) return
    const isStuck = isStuckIn(world, state.doors, is.place, CONFIG)
    expect(isStuck, JSON.stringify([was, is])).toBe(false)
    if (isOffFeet(was)) return
    const far = Math.hypot(is.place.x - was.place.x, is.place.y - was.place.y)
    expect(far).toBeLessThanOrEqual(CONFIG.guestSpeed + 1)
  })

describe.each(ROOMS)("a guest awake in %s", (room) => {
  const { atDesk } = innWorld.guestRooms[room]
  const chair = innWorld.rooms[room].furniture.find(
    ({ kind }) => kind === "desk-chair",
  )!
  const toDesk = statesUntil(
    innWorld,
    beforeWaking(innWorld, room),
    isWorking(room),
  )
  const toBed = statesUntil(innWorld, toDesk.at(-1)!, isReading(room))
  const { id } = guestIn(toDesk[0], room)
  const doings = (states: readonly GameState[]) =>
    states
      .map((state) => guestIn(state, room).doing)
      .map((doing) =>
        typeof doing === "object" && "rises" in doing ? "rising" : doing,
      )
      .filter((doing, i, all) => doing !== all[i - 1])

  it("reads for a while, gets up, walks to the desk and works there", () => {
    expect(doings(toDesk)).toEqual([
      ...["sleeping", "reading", "rising", "toDesk", "working"],
    ])
    const reading = toDesk.filter(isReading(room))
    const { from, to } = CONFIG.byDay.readFirst
    const read = minutesOf(reading.at(-1)!) - minutesOf(reading[0])
    expect(read).toBeGreaterThanOrEqual(from - 1)
    expect(read).toBeLessThanOrEqual(to + 1)
    expectToWalk(innWorld, toDesk, id)
    // They sit down from beside the chair.
    const [before, last] = toDesk.slice(-2).map((each) => guestIn(each, room))
    const near = Math.hypot(
      before.place.x - atDesk!.x,
      before.place.y - atDesk!.y,
    )
    expect(near).toBeLessThanOrEqual(CONFIG.guestSpeed)
    expect(isWithin(last.place, chair)).toBe(true)
    expect(isAtDesk(last)).toBe(true)
    expect(isInBed(last)).toBe(false)
  })

  it("goes back to bed after a while, and reads there", () => {
    expect(doings(toBed)).toEqual(["working", "rising", "toBed", "reading"])
    const working = toBed.filter(isWorking(room))
    const { from, to } = CONFIG.byDay.work
    const worked = minutesOf(working.at(-1)!) - minutesOf(working[0])
    // Part of it was to get there.
    expect(worked).toBeGreaterThanOrEqual(from - 15)
    expect(worked).toBeLessThanOrEqual(to + 1)
    expectToWalk(innWorld, toBed, id)
    expect(guestIn(toBed.at(-1)!, room).place).toSatisfy(isInBedOf(room))
  })

  it("stands up from where they sat or lay to right beside it", () => {
    for (const states of [toDesk, toBed]) {
      const rising = states.filter((state) => {
        const { doing } = guestIn(state, room)
        return typeof doing === "object" && "rises" in doing
      })
      // The last step of it has them stand.
      expect(rising).toHaveLength(CONFIG.riseSteps - 1)
      const from = guestIn(states[states.indexOf(rising[0]) - 1], room).place
      for (const state of rising)
        expect(guestIn(state, room).place).toEqual(from)
      const { place } = guestIn(
        states[states.indexOf(rising.at(-1)!) + 1],
        room,
      )
      expect(Math.hypot(place.x - from.x, place.y - from.y)).toBeLessThan(
        2 * CONFIG.unitsPerTile,
      )
    }
  })

  it("goes to bed from the desk when they are tired", () => {
    const working = toDesk.at(-1)!
    const bed = bedtimeOf(guestIn(working, room), CONFIG)
    const guests = working.guests.map((guest) =>
      guest.id === id ? { ...guest, busyUntil: bed + HOUR } : guest,
    )
    const evening = at({ ...working, guests }, bed - 1)
    const states = statesUntil(innWorld, evening, (state) =>
      isAsleep(guestIn(state, room)),
    )
    expect(doings(states)).toEqual(["working", "rising", "toBed", "sleeping"])
    expect(minutesOf(states.at(-1)!)).toBeLessThan(bed + HOUR / 2)
    // And the next morning it is the same again.
    const asleep = tick(innWorld, states.at(-1)!, {})
    const { level, at: since, falls } = guestIn(asleep, room).tired
    const slept = (level - CONFIG.tiredness.restedAt) / falls
    const morning = at(asleep, since + Math.floor(slept) - 1)
    const next = statesUntil(innWorld, morning, isWorking(room))
    expect(doings(next)).toEqual([
      ...["sleeping", "reading", "rising", "toDesk", "working"],
    ])
  })
})

describe("someone up in their room", () => {
  const states = statesUntil(
    innWorld,
    beforeWaking(innWorld, ROOM),
    isWorking(ROOM),
  )
  const working = states.at(-1)!
  const on = (doing: (guest: Guest) => boolean) =>
    states.find((state) => doing(guestIn(state, ROOM)))!
  const rising = on(
    ({ doing }) =>
      typeof doing === "object" && "rises" in doing && doing.rises > 0,
  )
  const walking = on(({ doing }) => doing === "toDesk")

  it("turns back to bed if they are tired on the way to the desk", () => {
    const { id } = guestIn(walking, ROOM)
    const bed = bedtimeOf(guestIn(walking, ROOM), CONFIG)
    for (const start of [rising, walking]) {
      const late = at(start, bed)
      const asleep = statesUntil(innWorld, late, (state) =>
        isAsleep(guestIn(state, ROOM)),
      )
      expect(asleep.some(isWorking(ROOM))).toBe(false)
      expectToWalk(innWorld, asleep, id)
    }
  })

  it("changes at times of their own, the same in every window", () => {
    const start = beforeWaking(innWorld, ROOM)
    const whenUp = [1, 2, 3, 4].map(
      (random) =>
        statesUntil(innWorld, { ...start, random }, ({ guests }) =>
          guests.some(({ doing }) => doing === "toDesk"),
        ).length,
    )
    expect(new Set(whenUp).size).toBeGreaterThan(2)
    expect(statesUntil(innWorld, start, isWorking(ROOM))).toEqual(states)
  })

  it("is disturbed by who comes in, and stays where they were", () => {
    const { interiorEntrance, hallwayEntrance } = innWorld.guestRooms[ROOM]
    const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
    const doors = Object.fromEntries(
      Object.keys(working.doors).map((id) => [id, true]),
    )
    const players = [
      { id: "ann", place: hallwayEntrance },
      { id: "bob", place: innWorld.guestRooms["room-1"].hallwayEntrance },
    ]
    let state: GameState = { ...working, doors, players }
    for (let i = 0; i < CONFIG.stepsPerSecond; i += 1)
      state = tick(innWorld, state, { ann: { ...NO_INPUT, moveY } })
    expect(roomAt(innWorld, state.players[0].place)).toBe(ROOM)
    const guest = guestIn(state, ROOM)
    const { place } = guestIn(working, ROOM)
    expect(guest).toMatchObject({ place, disturbed: true })
    expect(isAtDesk(guest)).toBe(true)
    expect(happinessOf(guest)).toBe(CONFIG.stars.ready + CONFIG.stars.disturbed)
    expect(guestIn(state, "room-1").disturbed).toBeUndefined()
  })

  it("isn't stopped by a player in their way, nor to be talked to", () => {
    for (const state of [rising, walking, working]) {
      const { place } = guestIn(state, ROOM)
      const ann = { id: "ann", place }
      const beside = { ...state, players: [ann, state.players[1]] }
      expect(interactionsOf(innWorld, beside, ann, CONFIG).tap?.kind).not.toBe(
        "talk",
      )
      expect(guestIn(tick(innWorld, beside, {}), ROOM)).toEqual(
        guestIn(tick(innWorld, state, {}), ROOM),
      )
    }
  })

  it("makes a state that others take, and that is saved as it is", () => {
    for (const each of [rising, walking, working]) {
      // The walk-in left mud where no save keeps it.
      const state = { ...each, mud: [] }
      expect(stateOf(state, innWorld)).toBe(state)
      const read = readSave(writeSave(state), { world: innWorld })
      if (!read.ok) throw new Error("It can't be read")
      expect(read.state).toEqual(state)
    }
  })

  it("doesn't get up in a room with no desk", () => {
    const { atDesk: _, ...bare } = innPlan.guestRooms[ROOM]
    void _
    const world = buildWorld({
      ...innPlan,
      guestRooms: { ...innPlan.guestRooms, [ROOM]: bare },
    })
    let state = beforeWaking(world, ROOM)
    for (let i = 0; i < stepsIn(3 * HOUR, CONFIG); i += 1) {
      state = tick(world, state, {})
      expect(isInBed(guestIn(state, ROOM))).toBe(true)
    }
    expect(stateOf(working, world)).toBeNull()
  })

  it("is dry once they have been to bed", () => {
    const [free] = ROOMS.filter(
      (room) => guestsIn(newGame(innWorld), room).length === 0,
    )
    const start = beforeWaking(innWorld, free)
    expect(guestIn(start, free).wet).toBe(true)
    const up = statesUntil(innWorld, start, isWorking(free)).at(-1)!
    expect(guestIn(up, free).wet).toBe(false)
  })
})

describe("two who share a bed", () => {
  const { sleepers = [] } = innPlan.guestRooms[ROOM]
  const world = buildWorld({
    ...innPlan,
    guestRooms: {
      ...innPlan.guestRooms,
      [ROOM]: {
        ...innPlan.guestRooms[ROOM],
        sleepers: [sleepers[0], sleepers[0]],
      },
    },
  })
  const start = beforeWaking(world, ROOM)
  const states = [start]
  // To the next morning
  for (let i = 0; i < CONFIG.stepsPerDay; i += 1)
    states.push(tick(world, states.at(-1)!, {}))

  it("never both go to the desk, and each has a turn at it", () => {
    const worked = new Set<string>()
    for (const state of states) {
      const both = guestsIn(state, ROOM)
      const there = both.filter(
        ({ doing }) => doing === "working" || doing === "toDesk",
      )
      expect(there.length).toBeLessThan(2)
      for (const { id, doing } of there) if (doing === "working") worked.add(id)
    }
    expect(worked.size).toBe(2)
  })

  it("lie on different sides, and walk round the bed", () => {
    for (const { id } of guestsIn(start, ROOM)) expectToWalk(world, states, id)
    for (const state of states) {
      const lying = guestsIn(state, ROOM).filter(isInBed)
      const places = lying.map(({ place }) => place.x)
      expect(new Set(places).size).toBe(lying.length)
    }
    // At night both are in it.
    const isNight = (state: GameState) => guestsIn(state, ROOM).every(isAsleep)
    expect(states.slice(CONFIG.stepsPerSecond).some(isNight)).toBe(true)
  })
})
