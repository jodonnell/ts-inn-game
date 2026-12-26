import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bringBat } from "@/src/sim/bat"
import { isLampLit, lampTapOf } from "@/src/sim/bats"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { seedRandom } from "@/src/shared/sim/random"
import { withAsked } from "@/src/sim/troubles"
import { tick } from "@/src/sim/tick"
import { isInStreet, roomAt, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { TAP } from "./states"

/*
 * A bat in the inn: where it flies, by which lamps are lit, which doors are open, and
 * who runs. What its guest does about it is in batPanic.test.ts.
 */

const { unitsPerTile: TILE, stepsPerSecond: SECOND } = CONFIG
const EVENING = 2 * DAY + 19 * HOUR
const LOBBY = roomAt(world, world.desk)
const [ROOM, OTHER] = Object.keys(world.guestRooms)
const HALLWAY = roomAt(world, world.guestRooms[ROOM].hallwayEntrance)
const FRONT_DOOR = world.rooms[LOBBY].doors.find(({ to }) =>
  isInStreet(world, world.rooms[to.room].markers[to.marker]),
)!.id
const TO_LOBBY = world.rooms[LOBBY].doors.find(
  ({ to }) => to.room === HALLWAY,
)!.id
const doorTo = (room: string) => doorOf(world, room)!.id
/** Out of everybody's way. */
const FAR = world.rooms["manager-room"].floors[0]
const AWAY: Place = {
  x: FAR.x + FAR.width / 2,
  y: FAR.y + FAR.height / 2,
}

type Scene = Readonly<{
  /** Where the bat is, */
  place?: Place
  /** the rooms whose lamps are out, */
  dark?: readonly string[]
  /** the doors that are open, */
  open?: readonly string[]
  /** and where Ann stands. */
  ann?: Place
}>
/** An inn without guests on a later evening, with a bat in one of its rooms. */
const withBat = ({ place, dark = [], open = [], ann = AWAY }: Scene = {}) => {
  const night = at(fridayNight(world), EVENING)
  const empty: GameState = {
    ...{ ...night, guests: [], troubles: { ...night.troubles, day: 2 } },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    doors: {
      ...night.doors,
      ...Object.fromEntries(open.map((d) => [d, true])),
    },
    players: [{ ...night.players[0], place: ann }],
  }
  const { bat, ...state } = bringBat(world, empty, CONFIG)
  const inRoom = place ?? world.guestRooms[ROOM].guestDestination
  const flies = { ...bat!.flies, place: inRoom }
  return { ...state, bat: { ...bat!, flies, dark } } as GameState
}

/** Every state for so many seconds, or until the bat is gone. */
const played = (
  start: GameState,
  seconds: number,
  ann: PlayerInput = NO_INPUT,
) => {
  const states = [start]
  for (let i = 0; i < seconds * SECOND && states.at(-1)!.bat; i += 1)
    states.push(tick(world, states.at(-1)!, { ann }))
  return states
}
const roomsOf = (states: readonly GameState[]) => [
  ...new Set(
    states.flatMap(({ bat }) => (bat ? [roomAt(world, bat.flies.place)] : [])),
  ),
]

it("finds a room dark while who stays there walks in their sleep", () => {
  const { bat } = withBat()
  const night = at(fridayNight(world), EVENING)
  const [guest] = night.guests
  const lit = (doing: Guest["doing"]) =>
    isLampLit(
      world,
      { ...night, bat, guests: [{ ...guest, plan: "stay", doing }] },
      guest.room!,
    )
  expect(lit("reading")).toBe(true)
  expect(lit("sleeping")).toBe(false)
  expect(lit({ sleepwalks: "about", steps: 0 })).toBe(false)
})

describe("a bat in a guest's room", () => {
  it("stays where a lamp is lit, though the door is open to a lit hallway", () => {
    const states = played(withBat({ open: [doorTo(ROOM)] }), 20)
    expect(roomsOf(states)).toEqual([ROOM])
    expect(states.at(-1)!.bat!.flies.place).not.toEqual(
      states[0].bat!.flies.place,
    )
  })

  it("flies out to the light once the lamps there are out", () => {
    const states = played(withBat({ open: [doorTo(ROOM)], dark: [ROOM] }), 10)
    expect(roomsOf(states)).toEqual([ROOM, HALLWAY])
  })

  it("stays behind a shut door, and where it is dark outside too", () => {
    const shut = played(withBat({ dark: [ROOM] }), 10)
    expect(roomsOf(shut)).toEqual([ROOM])
    const dark = [ROOM, HALLWAY]
    const nowhere = played(withBat({ open: [doorTo(ROOM)], dark }), 10)
    expect(roomsOf(nowhere)).toEqual([ROOM])
  })

  it("goes on to the lobby, and out of the front door for good", () => {
    const open = [TO_LOBBY, FRONT_DOOR]
    const place = world.guestRooms[ROOM].hallwayEntrance
    const inLobby = played(withBat({ place, open, dark: [HALLWAY] }), 15)
    expect(roomsOf(inLobby)).toEqual([HALLWAY, LOBBY])
    const last = inLobby.at(-1)!
    const dark = [HALLWAY, LOBBY]
    const out = played({ ...last, bat: { ...last.bat!, dark } }, 15)
    expect(out.at(-1)!.bat).toBeNull()
    expect(out.some(({ players }) => players[0].said)).toBe(true)
  })

  it("goes for a lit room that somebody left open on the way", () => {
    const place = world.guestRooms[OTHER].hallwayEntrance
    const open = [doorTo(OTHER)]
    const states = played(withBat({ place, open, dark: [HALLWAY] }), 10)
    expect(roomsOf(states)).toEqual([HALLWAY, OTHER])
  })

  it("is driven back by who runs near it, and not by who walks", () => {
    const place = world.guestRooms[ROOM].hallwayEntrance
    const ann = { x: place.x + 3 * TILE, y: place.y + TILE / 2 }
    const start = withBat({ place, ann, open: [doorTo(ROOM)], dark: [ROOM] })
    const walks = played(start, 1, { ...NO_INPUT, moveX: 1 })
    expect(roomsOf(walks)).toEqual([HALLWAY])
    const runs = played(start, 1, { ...NO_INPUT, moveX: 1, runs: true })
    expect(roomsOf(runs)).toEqual([HALLWAY, ROOM])
  })

  it("is let out from under a door that is shut on it", () => {
    const { doorway } = doorOf(world, ROOM)!
    const place = {
      x: Math.round(doorway!.x + doorway!.width / 2),
      y: Math.round(doorway!.y + doorway!.height / 2),
    }
    const [, next] = played(withBat({ place }), 1)
    expect([ROOM, HALLWAY]).toContain(roomAt(world, next.bat!.flies.place))
    expect(next.bat!.flies.place).not.toEqual(place)
  })

  it("is gone by itself in the end, and lamps are lit again", () => {
    const start = withBat({ dark: [HALLWAY] })
    const lasts = { ...start.bat!, until: EVENING + 2 }
    const states = played({ ...start, bat: lasts }, 60)
    const end = states.at(-1)!
    expect(end.bat).toBeNull()
    expect(isLampLit(world, end, HALLWAY)).toBe(true)
  })

  it("comes to one room in one game, and to another in another", () => {
    const night = at(fridayNight(world), DAY + HOUR)
    const rooms = Array.from({ length: 12 }, (_, seed) => {
      const random = seedRandom(seed)
      const { bat } = bringBat(world, { ...night, random }, CONFIG)
      return roomAt(world, bat!.flies.place)
    })
    expect(new Set(rooms).size).toBeGreaterThan(2)
  })

  it("lasts long enough to be led out, but no longer than the evening", () => {
    const { until } = withBat().bat!
    expect(until - EVENING).toBeGreaterThan(2 * HOUR)
    expect(until).toBeLessThan(3 * DAY)
  })
})

describe("the lamps while a bat is about", () => {
  /** Everywhere in a room that a player can stand, half a tile apart. */
  const spotsIn = (room: string) =>
    world.rooms[room].floors.flatMap((floor) => {
      const { furniture, fixtures } = world.rooms[room]
      const half = CONFIG.playerHalfSize
      const spots: Place[] = []
      for (let x = floor.x + half; x <= floor.x + floor.width - half; x += half)
        for (
          let y = floor.y + half;
          y <= floor.y + floor.height - half;
          y += half
        )
          if (
            ![...furniture, ...fixtures].some(
              (thing) =>
                x > thing.x - half &&
                x < thing.x + thing.width + half &&
                y > thing.y - half &&
                y < thing.y + thing.height + half,
            )
          )
            spots.push({ x, y })
      return spots
    })
  const tapAt = (state: GameState, place: Place) => {
    const player = { ...state.players[0], place }
    return interactionsOf(world, state, player, CONFIG).tap
  }
  const start = withBat()
  // No bat gets out into the street, nor down to the cellar.
  const indoors = Object.entries(world.rooms).filter(
    ([, { lamps, floors }]) =>
      lamps.length > 0 && !["street", "cellar"].includes(floors[0].kind),
  )

  it.each(indoors.map(([room]) => room))(
    "are put out and lit again from somewhere in %s",
    (room) => {
      const spot = spotsIn(room).find(
        (place) => tapAt(start, place)?.kind === "lamp",
      )!
      expect(spot).toBeDefined()
      const there = {
        ...start,
        players: [{ ...start.players[0], place: spot }],
      }
      expect(isLampLit(world, there, room)).toBe(true)
      const out = tick(world, there, { ann: TAP })
      expect(out.bat!.dark).toEqual([room])
      expect(isLampLit(world, out, room)).toBe(false)
      const lit = tick(world, tick(world, out, {}), { ann: TAP })
      expect(lit.bat!.dark).toEqual([])
    },
  )

  it("are nothing to use while there is none", () => {
    const place = spotsIn(HALLWAY).find((each) =>
      lampTapOf(world, start, each, CONFIG),
    )!
    expect(lampTapOf(world, { ...start, bat: null }, place, CONFIG)).toBeNull()
  })

  it("give no light while the power is out, and the street always does", () => {
    const out = { ...start, power: { out: start.step, work: 0 } }
    expect(isLampLit(world, out, HALLWAY)).toBe(false)
    const street = roomAt(world, world.wayOut!)
    expect(isLampLit(world, out, street)).toBe(true)
  })
})

describe("the state of a bat", () => {
  it("is kept by a save, and there is none in a new one", () => {
    const start = withBat({ dark: [HALLWAY] })
    const state = played(start, 2).at(-1)!
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    expect(read).toMatchObject({ ok: true, state: { bat: state.bat } })
    const none = readSave(writeSave({ ...state, bat: null }), { world })
    expect(none).toMatchObject({ ok: true, state: { bat: null } })
  })

  it("must fit the inn", () => {
    const state = withBat()
    const bat = state.bat!
    for (const wrong of [
      { ...bat, dark: ["nowhere"] },
      { ...bat, dark: [HALLWAY, HALLWAY] },
      { ...bat, until: -1 },
      { ...bat, flies: { ...bat.flies, sits: -1 } },
    ])
      expect(stateOf({ ...state, bat: wrong }, world)).toBeNull()
  })

  it("ends at the latest as everybody has gone to bed", () => {
    const start = withBat()
    const night = at(start, 2 * DAY + 21 * HOUR)
    const abed = {
      ...{ ...night, bat: { ...start.bat!, until: 3 * DAY } },
      players: [{ ...night.players[0], inBed: 2 }],
    }
    expect(tick(world, abed, {}).bat).toBeNull()
  })
})

describe("a bat on a later evening", () => {
  const { bat: rules } = CONFIG.troubles
  const day = CONFIG.troubles.fromDay
  const { troubles } = withAsked(fridayNight(world), "bat", day, CONFIG)
  const [{ at: batAt }] = troubles.due
  /** Everybody lies in bed, for longer than usual, a minute before it comes. */
  const before = (): GameState => {
    const night = at(fridayNight(world), batAt - 1)
    const guests = night.guests.map((guest) => ({
      ...guest,
      ...{ checksOut: 9, alarm: 9 * DAY },
      tired: { ...guest.tired, at: Math.floor(batAt - 1) },
    }))
    return { ...night, guests, troubles }
  }
  const emptied = (state: GameState): GameState => {
    const all = Object.keys(state.keys).map((room) => [room, "rack"] as const)
    return { ...state, guests: [], keys: Object.fromEntries(all) }
  }
  /** Every state for so many minutes of the clock. */
  const passed = (start: GameState, minutes: number) => {
    const states = [start]
    while (minutesOf(states.at(-1)!) < minutesOf(start) + minutes)
      states.push(tick(world, states.at(-1)!, {}))
    return states
  }

  it("comes once, into a room with a guest in it", () => {
    const states = passed(before(), 4)
    const came = states.findIndex(({ bat }) => bat)
    const { bat, guests } = states[came]
    expect(minutesOf(states[came])).toBeGreaterThanOrEqual(batAt)
    expect(minutesOf(states[came - 1])).toBeLessThan(batAt)
    expect(states[came]).not.toHaveProperty("batComesBy")
    const room = roomAt(world, bat!.flies.place)
    expect(guests.map((guest) => guest.room)).toContain(room)
    expect(stateOf(states[came], world)).toBe(states[came])
  })

  it("waits for somebody to be in, but not for ever", () => {
    const nobody = emptied(before())
    const waits = passed(nobody, 4).at(-1)!
    expect(waits.bat).toBeNull()
    expect(waits.batComesBy).toBe(batAt + rules.waits)
    expect(stateOf(waits, world)).toBe(waits)
    expect(stateOf({ ...waits, batComesBy: -1 }, world)).toBeNull()
    const late = at(waits, batAt + rules.waits)
    const given = passed(late, 1).at(-1)!
    expect(given.bat).toBeNull()
    expect(given).not.toHaveProperty("batComesBy")
  })
})
