import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { numberIdOf } from "@/src/sim/numbers"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { doorOf } from "@/src/sim/doors"
import { tick } from "@/src/sim/tick"
import { placeOf, roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf, until } from "./saturday"
import { guestOf } from "./states"
import { asleepSince, atEase, awakeSince, onlyResting, outOfBed } from "./tired"

const ROOMS = Object.keys(world.guestRooms)
const game = createGame(world, { seed: 1, players: ["ann"] })
/** Of these two rooms, each has its guest from the start. */
const [HOME, OTHER] = game.guests.flatMap(({ wasHere, room }) =>
  wasHere && room !== null ? [room] : [],
)
const ID = "pat"
const HOST = "sam"
const NOON = 12 * HOUR

const HALLWAY = roomAt(world, world.guestRooms[HOME].hallwayEntrance)
/** In the hallway, in front of the door from the lobby. */
const FROM_LOBBY = placeOf(
  world.rooms,
  world.rooms[roomAt(world, world.desk)].doors.find(
    ({ to }) => to.room === HALLWAY,
  )!.to,
)

const lyingFar = { kind: "floor", ...world.desk } as const
const off = (...rooms: readonly string[]): GameState["numbers"] =>
  Object.fromEntries(rooms.map((room) => [numberIdOf(room), lyingFar]))

/** Somebody back from the street, on their way up, and another in the other room. */
const comingHome = (
  change: Partial<GameState>,
  host: Partial<Guest> = { ...awakeSince(NOON), doing: "reading" },
  plan: Guest["plan"] = "comeBack",
): GameState => {
  const from = (room: string) => {
    const guest = game.guests.find((each) => each.room === room)!
    return { ...outOfBed(onlyResting(guest)), ...atEase }
  }
  const { doing: _, craving: __, ...home } = from(HOME)
  const { craving: ___, ...there } = from(OTHER)
  void [_, __, ___]
  const guests: Guest[] = [
    {
      ...{ ...home, id: ID, plan, ...awakeSince(NOON), checksOut: 3 },
      place: FROM_LOBBY,
    },
    { ...there, id: HOST, checksOut: 3, ...host },
  ]
  return {
    ...{ ...at(game, NOON), guests, mud: [] },
    arrivals: { day: 1000, came: 0, due: [] },
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    keys: Object.fromEntries(
      ROOMS.map((room) => {
        const id = { [HOME]: ID, [OTHER]: HOST }[room]
        return [room, id ? { kind: "guest", id } : "rack"]
      }),
    ),
    players: [{ id: "ann", place: world.desk }],
    ...change,
  }
}
/** Their number is off, and so are those of all other doors but these. */
const allOffBut = (...rooms: readonly string[]) => ({
  numbers: off(...ROOMS.filter((room) => !rooms.includes(room))),
})
/** With their own number on the door of the other, where they are sure to go. */
const misled = {
  numbers: off(...ROOMS.filter((room) => room !== HOME)),
  wrongNumbers: { [OTHER]: HOME },
}
const isHome = (state: GameState) => guestOf(state, ID).plan === "stay"
const play = (start: GameState) => until(world, start, isHome)
const roomsOf = (states: readonly GameState[]) => [
  ...new Set(states.map((state) => roomAt(world, guestOf(state, ID).place))),
]

describe("a guest whose door has lost its number", () => {
  it("goes straight home while all numbers are where they should be", () => {
    expect(roomsOf(play(comingHome({})))).toEqual([HALLWAY, HOME])
  })

  it.each(["comeBack", "goUp", "walk"] as const)(
    "walks into the room with their number, and only then home: %s",
    (plan) => {
      const start = comingHome(misled, undefined, plan)
      const isOver = (state: GameState) =>
        ["stay", "inspect"].includes(guestOf(state, ID).plan)
      const states = until(world, start, isOver)
      expect(roomsOf(states)).toEqual([HALLWAY, OTHER, HOME])
      const last = guestOf(states.at(-1)!, ID)
      expect(last.astray).toBeUndefined()
      expect(last.lostWay).toBe(true)
      const said = states.map((state) => guestOf(state, ID).says?.line)
      expect(said).toContain("isNotMyRoom")
    },
  )

  it("tries another door without its number, and one time only", () => {
    const start = comingHome(allOffBut())
    const rooms = roomsOf(play(start))
    expect(rooms).toHaveLength(3)
    expect(rooms[1]).not.toBe(HOME)
    expect(rooms.at(-1)).toBe(HOME)
  })

  it("isn't fooled once every other door has its number", () => {
    const others = ROOMS.filter((room) => room !== HOME)
    expect(roomsOf(play(comingHome(allOffBut(...others))))).toEqual([
      ...[HALLWAY, HOME],
    ])
  })

  it("turns round if their own number is hung up before they are in", () => {
    const states = until(
      world,
      comingHome(misled),
      (state) => guestOf(state, ID).astray !== undefined,
    )
    const hung = { ...states.at(-1)!, numbers: {}, wrongNumbers: {} }
    const rooms = roomsOf(play(hung))
    expect(rooms).not.toContain(OTHER)
  })

  it("isn't sent into a closed room", () => {
    const start = comingHome(allOffBut())
    const closedRooms = ROOMS.filter((room) => room !== HOME && room !== OTHER)
    const rooms = roomsOf(play({ ...start, closedRooms }))
    expect(rooms).toEqual([HALLWAY, OTHER, HOME])
  })

  it("goes home if the room is closed before they are in", () => {
    const start = comingHome(misled)
    const guests = start.guests
      .filter(({ id }) => id === ID)
      .map((guest) => ({ ...guest, astray: { room: OTHER, looked: 0 } }))
    const keys = { ...start.keys, [OTHER]: "rack" as const }
    const closed = { ...start, guests, keys, closedRooms: [OTHER] }
    expect(roomsOf(play(closed))).toEqual([HALLWAY, HOME])
  })

  it("is shouted at by who is up in there, whom it bothers once", () => {
    const states = play(comingHome(misled))
    const inside = states.find(
      (state) => roomAt(world, guestOf(state, ID).place) === OTHER,
    )!
    expect(guestOf(inside, HOST)).toMatchObject({
      ...{ strangerIn: true, doing: { upset: 0, then: "reading" } },
      says: { line: "isMyRoom", since: inside.step },
    })
    const { reasons } = stayOf(guestOf(inside, HOST))!
    expect(reasons).toContain("strangerIn")
    const later = until(
      world,
      states.at(-1)!,
      (state) => typeof guestOf(state, HOST).doing === "string",
    )
    expect(["reading", "working"]).toContain(guestOf(later.at(-1)!, HOST).doing)
  })

  it("wakes who sleeps in there, and they sleep on later", () => {
    const states = play(comingHome(misled, asleepSince(NOON)))
    const host = states.map((state) => guestOf(state, HOST))
    const woken = host.find(({ doing }) => doing !== "sleeping")!
    expect(woken).toMatchObject({ doing: { upset: 0 }, strangerIn: true })
    const later = until(
      world,
      states.at(-1)!,
      (state) => guestOf(state, HOST).doing === "sleeping",
    )
    expect(guestOf(later.at(-1)!, HOST).abed).toBe(true)
  })

  it("leaves the doors as they were, and is saved on the way", () => {
    const states = play(comingHome(misled))
    const { id } = doorOf(world, OTHER)!
    expect(states.some(({ doors }) => doors[id])).toBe(true)
    expect(states.at(-1)!.doors[id]).toBe(false)
    for (const state of states.filter((_, i) => i % 5 === 0))
      expect(stateOf(state, world), `${state.step}`).toBe(state)
    const inside = states.find(
      (state) => (guestOf(state, ID).astray?.looked ?? 0) > 0,
    )!
    const read = readSave(writeSave(inside), { world })
    if (!read.ok) throw new Error(read.problem)
    expect(guestOf(read.state, ID).astray).toEqual(guestOf(inside, ID).astray)
    for (const astray of [
      { room: HOME, looked: 1 },
      { room: "attic", looked: 1 },
      { room: OTHER, looked: -1 },
    ]) {
      const guests = inside.guests.map((guest) =>
        guest.id === ID ? { ...guest, astray } : guest,
      )
      expect(stateOf({ ...inside, guests }, world)).toBeNull()
    }
  })
})

it("ends by itself: a whole day that nobody sees to leaves no one lost", () => {
  const night = createGame(world, { seed: 3, players: ["ann"] })
  const { arrivals } = night
  const morning = {
    ...at({ ...fridayNight(world), arrivals }, DAY + 9 * HOUR),
    troubles: {
      ...{ random: 5, day: 1, seen: ["room-numbers"] },
      due: [{ id: "room-numbers", at: DAY + 10 * HOUR }],
    },
  }
  let state: GameState = morning
  const wasLost = new Set<string>()
  const end = 2 * DAY + CONFIG.newDay
  for (let i = 0; minutesOf(state) < end; i += 1) {
    state = tick(world, state, {})
    for (const { id, astray } of state.guests) if (astray) wasLost.add(id)
    if (i % 200 === 0) expect(stateOf(state, world), `${i}`).toBe(state)
  }
  expect(wasLost.size).toBeGreaterThan(0)
  expect(state.numbers).toEqual({})
  expect(state.guests.filter(({ astray }) => astray)).toEqual([])
  for (const { plan, room, place } of state.guests)
    if (plan === "stay") expect(roomAt(world, place)).toContain(room)
})
