import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { releaseBees } from "@/src/sim/bees"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { distance, middleOf, roomAt, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

const LOBBY = roomAt(world, world.desk)
const FRONT = frontDoorOf(world)!.id
const HALL_DOOR = world.rooms[LOBBY].doors.find(
  ({ to }) => to.room === "hallway",
)!.id
const DAY_OF_BEES = 2 * DAY
const NOTHING_ELSE = { troubles: { random: 1, day: 2, due: [], seen: [] } }

/** An inn without guests, by day, in which bees have just come in. */
const swarming = (
  changes: Partial<GameState> = {},
  minutes = DAY_OF_BEES + 12 * HOUR,
): GameState => {
  const night = at(fridayNight(world), minutes)
  const empty = {
    ...{ ...night, ...NOTHING_ELSE, guests: [], ...changes },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack" as const]),
    ),
  }
  const away = empty.players.map((player) => ({
    ...player,
    place: world.guestRooms["room-1"].guestDestination,
  }))
  return releaseBees(world, { ...empty, players: changes.players ?? away })
}
const open = (state: GameState, ...ids: string[]): GameState => ({
  ...state,
  doors: { ...state.doors, ...Object.fromEntries(ids.map((id) => [id, true])) },
})
/** Every state for so many minutes. */
const played = (start: GameState, minutes: number) => {
  const states = [start]
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1)
    states.push(tick(world, states.at(-1)!, {}))
  return states
}
const placesOf = (states: readonly GameState[]) =>
  states.flatMap(({ bees }) => (bees ? [bees.place] : []))
const roomsOf = (states: readonly GameState[]) =>
  new Set(placesOf(states).map((place) => roomAt(world, place)))

const { hallwayEntrance: CUP_AT } = world.guestRooms["room-1"]
const { width, height } = CONFIG.coffee.cupSize
const LYING = {
  kind: "floor" as const,
  ...{ x: CUP_AT.x - width / 2, y: CUP_AT.y - height / 2 },
}
const CUPS = { "cup-1": LYING }

describe("a swarm of bees", () => {
  it("comes in by the front door, and drifts about", () => {
    const states = played(swarming(), 60)
    expect(roomsOf(states)).toEqual(new Set([LOBBY]))
    const places = placesOf(states)
    expect(places).toHaveLength(states.length)
    const far = Math.max(...places.map((each) => distance(each, places[0])))
    expect(far).toBeGreaterThan(3 * CONFIG.unitsPerTile)
    places.slice(1).forEach((place, i) => {
      expect(distance(place, places[i])).toBeLessThanOrEqual(
        CONFIG.bees.speed + 1,
      )
    })
  })

  it("gets through open doors, and not through shut ones", () => {
    const start = open(swarming(), HALL_DOOR)
    expect(roomsOf(played(start, 240))).toEqual(new Set([LOBBY, "hallway"]))
  })

  it("likes guest rooms better than others", () => {
    const inside = Object.keys(swarming().doors).filter((id) => id !== FRONT)
    const start = open(swarming({}, DAY_OF_BEES + 9 * HOUR), ...inside)
    const rooms = placesOf(played(start, 9 * HOUR))
      .slice(stepsIn(HOUR, CONFIG))
      .map((place) => roomAt(world, place))
    const inGuestRooms = rooms.filter((room) => room in world.guestRooms)
    expect(inGuestRooms.length).toBeGreaterThan(rooms.length / 2)
  })

  it("doesn't go out by itself, as it likes it inside", () => {
    const states = played(open(swarming(), FRONT), 5 * HOUR)
    expect(roomsOf(states)).toEqual(new Set([LOBBY]))
  })

  it("leaves by itself in the evening, also with all doors shut", () => {
    const { leavesAt } = CONFIG.bees
    const start = swarming({}, DAY_OF_BEES + leavesAt - 10)
    const room = world.guestRooms["room-3"].guestDestination
    const shutIn = { ...start, bees: { ...start.bees!, place: room } }
    const states = played(shutIn, 2 * HOUR)
    expect(states[stepsIn(5, CONFIG)].bees).toBeDefined()
    expect(states.at(-1)!.bees).toBeUndefined()
  })

  it("isn't caught for good in a doorway whose door is shut on it", () => {
    const { doorway } = world.rooms[LOBBY].doors.find(
      ({ id }) => id === HALL_DOOR,
    )!
    const start = swarming()
    const caught = { ...start.bees!, place: middleOf(doorway!) }
    const states = played({ ...start, bees: caught }, 60)
    const far = placesOf(states).map((at) => distance(at, caught.place))
    expect(Math.max(...far)).toBeGreaterThan(2 * CONFIG.unitsPerTile)
  })

  it("goes to a cup of coffee, with all its sugar, and stays there", () => {
    const start = open(swarming({ cups: CUPS }), HALL_DOOR)
    const all = played(start, 60)
    const { place } = all.at(-1)!.bees!
    const far = distance(place, CUP_AT)
    expect(far).toBeLessThan(2 * CONFIG.unitsPerTile)
    expect(all.at(-1)!.bees!.smells).toBe(true)
    expect(stateOf(all.at(-1)!, world)).toBe(all.at(-1))
  })

  it("doesn't smell one behind a shut door, nor an empty cup", () => {
    const shut = swarming({ cups: CUPS })
    expect(played(shut, 30).some(({ bees }) => bees?.smells)).toBe(false)
    const empty = swarming({ cups: { "used-settee-1": LYING } })
    expect(played(empty, 30).some(({ bees }) => bees?.smells)).toBe(false)
  })

  it("follows who carries one, out of the front door for good", () => {
    const [ann] = fridayNight(world).players
    const cups = { "cup-1": { kind: "carried" as const, by: ann.id } }
    const inside = { ...ann, place: world.desk }
    const start = open(swarming({ cups, players: [inside] }), FRONT)
    const near = played(start, 40).at(-1)!
    expect(near.bees!.smells).toBe(true)
    expect(distance(near.bees!.place, world.desk)).toBeLessThan(
      2 * CONFIG.unitsPerTile,
    )
    const { doors } = world.rooms[LOBBY]
    const { to } = doors.find(({ id }) => id === FRONT)!
    const place = world.rooms[to.room].markers[to.marker]
    const led = played({ ...near, players: [{ ...ann, place }] }, 60)
    expect(led.at(-1)!.bees).toBeUndefined()
  })

  it("is the same in a game that is saved and loaded", () => {
    for (const state of played(swarming(), 20).filter((_, i) => i % 50 === 0)) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state))
      if (!read.ok) throw new Error(read.problem)
      expect(read.state.bees).toEqual(state.bees)
    }
    const state = swarming()
    const nowhere: Place = { x: -1, y: -1 }
    const lost = { ...state, bees: { ...state.bees!, place: nowhere } }
    expect(stateOf(lost, world)).toBeNull()
  })

  it("comes in once at its time, in a game begun with guests up in their rooms", () => {
    const start = laterDay(world, { seed: 1, players: ["ann"], event: "bees" })
    const { at: due } = start.troubles.due.find(({ id }) => id === "bees")!
    const states = played(start, due - minutesOf(start) + 1)
    const came = states.findIndex(({ bees }) => bees)
    expect(minutesOf(states[came])).toBeGreaterThanOrEqual(due)
    expect(minutesOf(states[came - 1])).toBeLessThan(due)
    expect(stateOf(states[came], world)).toBe(states[came])
    const atHome = states[came].guests.filter(({ plan }) => plan === "stay")
    expect(atHome.length).toBeGreaterThan(1)
  })
})
