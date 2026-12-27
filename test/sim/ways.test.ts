import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { roundThings, turnAtDesk } from "@/src/sim/ways"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { walkTowards } from "@/src/sim/strolling"
import { lineSteps } from "@/src/sim/speech"
import { busyMorning } from "./busyMorning"

const { desk, wayOut, rooms } = world
const LOBBY = roomAt(world, desk)
const game = busyMorning(world, { seed: 1, players: ["ann"] })
const [walkIn] = game.guests
const isSame = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** Where someone stands who has just come in from the hallway or the street. */
const { "hallway-door": HALLWAY, "front-door": FRONT } = rooms[LOBBY].markers
/** In the hallway, by the lobby's door, and in the street, in its middle. */
const { "lobby-door": HALLWAY_SIDE } = rooms.hallway.markers
const IN_STREET = middleOf(rooms[roomAt(world, wayOut!)].floors[0])
/** As many as the inn has rooms can stand at the desk. */
const ROW = Object.keys(world.guestRooms).map((_, i) => ({
  ...desk,
  x: desk.x + i * CONFIG.guestSize,
}))

/** Every place on the way between two spots of the lobby. */
const wayBetween = (from: Place, to: Place) => {
  const way = [from]
  while (!isSame(way.at(-1)!, to)) {
    expect(way.length).toBeLessThan(500)
    const next = roundThings(world, LOBBY, way.at(-1)!, to, CONFIG)
    way.push(walkTowards(way.at(-1)!, next, CONFIG).end)
  }
  return way
}

describe("the ways of guests through the lobby", () => {
  const places: [string, Place][] = [
    ["the hallway", HALLWAY],
    ["the front door", FRONT],
    ...ROW.map((spot, i): [string, Place] => [`spot ${i + 1}`, spot]),
  ]
  const pairs = places.flatMap(([from, start]) =>
    places
      .filter(([to]) => to !== from)
      .map(([to, end]) => [from, to, start, end] as const),
  )

  it.each(pairs)(
    "lead round all that stands there: %s to %s",
    (...[, , a, b]) => {
      for (const place of wayBetween(a, b))
        expect(isStuckIn(world, game.doors, place, CONFIG)).toBe(false)
    },
  )
})

describe("a guest who goes out into the street", () => {
  const leaving = (place: Place): GameState => ({
    ...game,
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [room, "rack" as const]),
    ),
    guests: [{ ...walkIn, place, plan: "leave", wet: false } as Guest],
  })
  /** Every place they are at until they are gone. */
  const wayOutFrom = (place: Place) => {
    const way: Place[] = []
    for (let state = leaving(place); state.guests.length > 0;) {
      expect(way.length).toBeLessThan(1500)
      const { place: at } = state.guests[0]
      way.push(at)
      expect(isStuckIn(world, state.doors, at, CONFIG)).toBe(false)
      state = tick(world, state, {})
    }
    return way
  }

  it.each(ROW.map((spot, i) => [i + 1, spot] as const))(
    "walks along the desk from spot %i of the row, and then up to the door",
    (_, spot) => {
      expect(stateOf(leaving(spot), world)).not.toBeNull()
      const turn = turnAtDesk(world)!
      expect(turn).toEqual({ x: FRONT.x, y: desk.y })
      const way = wayOutFrom(spot)
      const inLobby = way.slice(
        0,
        way.findIndex((at) => isSame(at, FRONT)),
      )
      expect(inLobby.some((at) => isSame(at, turn))).toBe(true)
      for (const { x, y } of inLobby)
        expect(y === desk.y || x === FRONT.x).toBe(true)
      expect(roomAt(world, way.at(-1)!)).toBe(roomAt(world, wayOut!))
    },
  )

  it("walks round the desk and the settee from the hallway", () => {
    const { "lobby-door": outside } = rooms.hallway.markers
    const way = wayOutFrom(outside)
    expect(way.some((at) => isSame(at, FRONT))).toBe(true)
  })

  /** Ann has said that there is no room, and the guest is about to have replied. */
  const turnedAway = (places: Readonly<Record<string, Place>>): GameState => {
    const since = game.step - lineSteps("turnedAway", CONFIG) + 1
    const talk = { guest: walkIn.id, line: "turnedAway", since } as const
    return {
      ...{ ...leaving(spot), playFrom: game.step },
      guests: [{ ...walkIn, waited: 0, answer: "given" }],
      players: Object.entries(places).map(([id, place]) => ({
        ...{ id, place },
        ...(id === "ann" && { talk }),
      })),
    }
  }
  const { counter, desk: spot } = world
  const BEHIND = { x: spot.x, y: middleOf(counter!.behind).y }

  it.each<[string, Readonly<Record<string, Place>>]>([
    ["one player", { ann: BEHIND }],
    ["a friend in the hallway", { ann: BEHIND, bob: HALLWAY_SIDE }],
    ["a friend in the street", { ann: BEHIND, bob: IN_STREET }],
  ])("is one who was told that there is no room, with %s", (_, places) => {
    const start = turnedAway(places)
    const frontDoor = rooms[LOBBY].doors.find(
      ({ to }) => to.room === roomAt(world, wayOut!),
    )!
    const states = [start]
    while (states.at(-1)!.guests.length > 0) {
      expect(states.length).toBeLessThan(1500)
      states.push(tick(world, states.at(-1)!, {}))
    }
    // They have said their line first.
    expect(states[1].players[0].talk).toBeUndefined()
    for (const [i, state] of states.slice(1, -1).entries()) {
      const [one, other] = [states[i].guests[0].place, state.guests[0].place]
      const far = Math.hypot(one.x - other.x, one.y - other.y)
      expect(far).toBeLessThanOrEqual(CONFIG.guestSpeed + 1)
      // It can be saved and gone on with at any time.
      expect(stateOf(state, world)).not.toBeNull()
    }
    const way = states.flatMap(({ guests }) => guests.map(({ place }) => place))
    expect(way.some((at) => isSame(at, FRONT))).toBe(true)
    expect(roomAt(world, way.at(-1)!)).toBe(roomAt(world, wayOut!))
    // The door opened for them, and is shut behind them before they are gone.
    const isOpen = states.map(({ doors }) => doors[frontDoor.id] === true)
    expect(isOpen).toContain(true)
    expect(isOpen.at(-2)).toBe(false)
    expect(states.at(-1)!.keys).toEqual(start.keys)
    expect(states.at(-1)!.payments).toEqual([])
  })
})
