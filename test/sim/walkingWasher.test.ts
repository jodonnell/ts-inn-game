import { describe, expect, it } from "vitest"
import { isAsleep } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { doorTapOf } from "@/src/sim/doors"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { placesForLaundry } from "@/src/sim/laundry"
import { linenIdsOf } from "@/src/sim/linen"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { walkToGoal } from "@/src/sim/strolling"
import { tick } from "@/src/sim/tick"
import { closetOf, hallwayOf, spotOfWasher } from "@/src/sim/washer"
import {
  distance,
  middleOf,
  placeOf,
  roomAt,
  type Place,
} from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, NOBODY_COMES } from "./saturday"
import { HOLD, PRESS } from "./states"

const { washer: rules, unitsPerTile: TILE } = CONFIG
const day = CONFIG.troubles.fromDay
const washerAt = day * DAY + 7 * HOUR
const CLOSET = closetOf(world)!
const HALLWAY = hallwayOf(world)!
const LOBBY = roomAt(world, world.desk)
const HOME = spotOfWasher(world)!
/** The middle of the hallway, along which it goes. */
const MIDDLE = middleOf(world.rooms[HALLWAY].floors[0])
const inLobby = middleOf(world.rooms[LOBBY].floors[0])

/** An inn without guests, a moment before it sets off, with players here. */
const before = (...places: Place[]): GameState => {
  const players = places.map((_, i) => `p${i + 1}`)
  const night = fridayNight(world, { players: players.length ? players : [] })
  return {
    ...at(night, washerAt - 1),
    ...NOBODY_COMES,
    guests: [],
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    players: places.map((place, i) => ({ id: players[i], place })),
    troubles: {
      ...{ random: 1, day, seen: ["walking-washer"] },
      due: [{ id: "walking-washer", at: washerAt }],
    },
  }
}
const play = (
  start: GameState,
  isDone: (state: GameState) => boolean,
  most = 2000,
) => {
  const states = [start]
  while (!isDone(states.at(-1)!)) {
    if (states.length > most) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, {}))
  }
  return states
}
const isInHallway = ({ walker }: GameState) =>
  walker !== undefined && roomAt(world, walker.place) === HALLWAY

describe("the washer that walks", () => {
  it("shakes in the closet, throws the door open and goes along the hallway", () => {
    const states = play(before(inLobby), isInHallway)
    const came = states.find(({ walker }) => walker)!
    expect(came.walker!.place).toEqual(HOME)
    expect(roomAt(world, HOME)).toBe(CLOSET)
    const door = world.rooms[CLOSET].doors[0].id
    expect(came.doors[door]).toBe(false)
    expect(states.at(-1)!.doors[door]).toBe(true)
  })

  it("opens the door of the closet again if somebody shuts it on its way out", () => {
    const [{ id }] = world.rooms[CLOSET].doors
    const isLeaving = ({ walker }: GameState) => walker?.does === "walks"
    const leaves = play(before(inLobby), isLeaving).at(-1)!
    const shut = { ...leaves, doors: { ...leaves.doors, [id]: false } }
    expect(tick(world, shut, {}).doors[id]).toBe(true)
  })

  it("goes from door to door, bangs at each for a while, and never leaves the hallway", () => {
    const out = play(before(inLobby), isInHallway).at(-1)!
    let count = 0
    const states = play(out, () => (count += 1) > 1500)
    const banged = new Set<string>()
    for (const { walker } of states) {
      expect(roomAt(world, walker!.place)).toBe(HALLWAY)
      if (walker!.does !== "bangs") continue
      const [near] = Object.entries(world.guestRooms).toSorted(
        ([, one], [, other]) =>
          distance(one.hallwayEntrance, walker!.place) -
          distance(other.hallwayEntrance, walker!.place),
      )
      banged.add(near[0])
    }
    expect(banged.size).toBeGreaterThan(1)
    expect(states.filter((state) => stateOf(state, world) !== state)).toEqual(
      [],
    )
  })
})

/** The washer in the hallway at a place, before it goes anywhere, with players there. */
const loose = (place: Place, ...players: Place[]): GameState => {
  const out = play(before(inLobby), isInHallway).at(-1)!
  const { way: _, ...walker } = out.walker!
  void _
  const { step } = out
  return {
    ...out,
    walker: { ...walker, place, does: "bangs", since: step },
    players: players.map((at, i) => ({ id: `p${i + 1}`, place: at })),
  }
}
const off = ({ x, y }: Place, right: number, down: number): Place => ({
  x: x + right * TILE,
  y: y + down * TILE,
})
const isHeld = ({ walker }: GameState) => walker?.does === "held"
const jobIn = (state: GameState, id = "p1") => {
  const player = state.players.find((each) => each.id === id)!
  return interactionsOf(world, state, player, CONFIG).hold
}
/** Plays so many steps in which these players hold E. */
const hold = (start: GameState, ids: readonly string[], most: number) => {
  const states = [start]
  const input = (each: PlayerInput) =>
    Object.fromEntries(ids.map((id) => [id, each]))
  for (let i = 0; i < most; i += 1)
    states.push(tick(world, states.at(-1)!, input(i === 0 ? PRESS : HOLD)))
  return states
}

/** As near to the front wall of the hallway as it gets, away from every door. */
const byWall = (): Place => {
  const { floors, doors } = world.rooms[HALLWAY]
  const [floor] = floors
  const isClear = (x: number) =>
    doors.every(
      (door) => x < door.x - 3 * TILE || x > door.x + door.width + 3 * TILE,
    )
  const y = floor.y + floor.height - TILE / 2
  const xs = Array.from(
    { length: floor.width / TILE - 6 },
    (_, i) => floor.x + (i + 3) * TILE,
  )
  return { x: xs.find(isClear)!, y }
}
/** One who follows the washer wherever it goes, and holds E as soon as they have hold of it. */
const follow = (start: GameState, most: number) => {
  const states = [start]
  for (let i = 0; states.at(-1)!.walker!.does !== "off"; i += 1) {
    if (i > most) throw new Error("They never got it")
    const now = states.at(-1)!
    const { place } = now.walker!
    const [player] = now.players
    const towards = (from: number, to: number) =>
      Math.abs(to - from) < 0.7 * TILE ? 0 : to > from ? 1 : -1
    states.push(
      tick(world, now, {
        [player.id]: {
          ...(!isHeld(now)
            ? NO_INPUT
            : isHeld(states[i - 1] ?? now)
              ? HOLD
              : PRESS),
          moveX: towards(player.place.x, place.x),
          moveY: towards(player.place.y, place.y),
        },
      }),
    )
  }
  return states
}

describe("who gets hold of the washer", () => {
  it("has it shy away from them, and no plug to pull meanwhile", () => {
    const start = loose(MIDDLE, off(MIDDLE, -1, 0))
    const next = hold(start, [], 3).at(-1)!
    expect(next.walker!.place.x).toBeGreaterThan(MIDDLE.x)
    expect(next.walker!.place.y).toBe(MIDDLE.y)
    expect(next.walker!.does).toBe("shies")
    expect(jobIn(next)).toBeNull()
  })

  it("has it run on for a bit, straight ahead, once it is out of their reach", () => {
    const start = loose(MIDDLE, off(MIDDLE, -1, 0))
    const states = play(start, ({ walker }) => walker!.does === "walks")
    const { place } = states.at(-1)!.walker!
    expect(distance(place, start.players[0].place)).toBeGreaterThan(
      rules.nearTiles * TILE + TILE / 2,
    )
    expect(place.y).toBe(MIDDLE.y)
  })

  it("holds it against a wall alone, until it slips away along that", () => {
    const wall = byWall()
    const states = play(
      loose(wall, off(wall, 0, -1.2)),
      ({ walker }) => walker!.does === "slips",
    )
    const held = states.filter(isHeld)
    expect(held.length).toBeGreaterThanOrEqual(rules.holds.from)
    expect(held.length).toBeLessThanOrEqual(rules.holds.to + 1)
    expect(jobIn(held[0])).toMatchObject({ type: "plug" })
    const gone = hold(states.at(-1)!, [], 4).at(-1)!.walker!
    expect(gone.place.x).not.toBe(wall.x)
  })

  it("gets away from who only stands there, wherever it was driven", () => {
    for (const right of [-1, 0, 1]) {
      const stands = off(MIDDLE, 0, -1.4)
      const start = loose(off(MIDDLE, right, 0), stands)
      const isGone = ({ walker }: GameState) =>
        distance(walker!.place, stands) > 6 * TILE
      expect(play(start, isGone, 300).length).toBeGreaterThan(1)
    }
  })

  it("goes on holding it as they step round it", () => {
    const wall = byWall()
    const start = loose(wall, off(wall, 0, -1.2))
    const held = play(start, isHeld).at(-1)!
    const { place } = held.walker!
    const beside = { ...held.players[0], place: off(place, 1.2, -0.2) }
    const next = tick(world, { ...held, players: [beside] }, {})
    expect(isHeld(next)).toBe(true)
    expect(next.walker!.place).toEqual(place)
    // And it can still get away from there.
    const states = play(
      { ...held, players: [beside] },
      ({ walker }) => walker!.does === "slips",
      rules.holds.to + 2,
    )
    const gone = hold(states.at(-1)!, [], 6).at(-1)!.walker!
    expect(distance(gone.place, beside.place)).toBeGreaterThan(
      distance(place, beside.place),
    )
  })

  it("holds it anywhere with somebody else, for one to pin it and one to pull", () => {
    const start = loose(MIDDLE, off(MIDDLE, -1.2, 0), off(MIDDLE, 1.2, 0))
    const most = rules.plugSteps + 5
    const states = hold(start, ["p2"], most)
    expect(states.at(-1)!.walker!.does).toBe("off")
    expect(states.at(-1)!.walker!.place).toEqual(MIDDLE)
    // Nobody pulls: it is held for as long as they stay.
    const waits = hold(start, [], 3 * rules.holds.to)
    expect(waits.slice(1).every(isHeld)).toBe(true)
    // Both pull
    const both = hold(start, ["p1", "p2"], most)
    const doneIn = (all: GameState[]) =>
      all.findIndex(({ walker }) => walker!.does === "off")
    expect(doneIn(both)).toBeLessThan(doneIn(states))
  })

  it("gets the plug out alone too, in a few goes", () => {
    for (const x of [-4, 3, 6]) {
      const states = follow(loose(MIDDLE, off(MIDDLE, x, 0.5)), 1200)
      const goes = states.filter(
        (state, i) => isHeld(state) && !isHeld(states[i - 1]),
      )
      expect(goes.length).toBeGreaterThan(1)
      expect(stateOf(states.at(-1), world)).toBe(states.at(-1))
    }
  })

  it("has to be there: who has left the game holds nothing", () => {
    const start = loose(MIDDLE, off(MIDDLE, -1, 0), off(MIDDLE, 1, 0))
    const idle = { ...NO_INPUT, away: "briefly" as const }
    const next = tick(world, start, { p1: idle, p2: idle })
    expect(isHeld(next)).toBe(false)
  })
})

/** The washer with its plug out, in the hallway at a place, with players there. */
const pulledOut = (place: Place, ...players: Place[]): GameState => {
  const state = loose(place, ...players)
  const { door: _, ...walker } = state.walker!
  void _
  return { ...state, walker: { ...walker, does: "off" } }
}
const hasCord = ({ walker }: GameState, id = "p1") => walker?.by === id

describe("the washer with its plug out", () => {
  const door = world.rooms[CLOSET].doors[0]
  const inFront = world.rooms[HALLWAY].markers[door.to.marker]
  const open = (state: GameState): GameState => ({
    ...state,
    doors: { ...state.doors, [door.id]: true },
  })

  it("stops by itself if nobody gets it, after some hours", () => {
    const start = at(loose(MIDDLE, inLobby), day * DAY + 12 * HOUR)
    const began = start.step - stepsIn(rules.lasts, CONFIG)
    const walker = { ...start.walker!, began: began + 3 }
    const states = hold({ ...start, walker }, [], 5)
    expect(states[1].walker!.does).not.toBe("off")
    expect(states.at(-1)!.walker!.does).toBe("off")
    // Nobody has its cord for having pulled at its plug.
    const pulled = { ...walker, work: rules.plugSteps - 1 }
    const players = start.players.map((each) => ({ ...each, workIn: 0 }))
    const next = hold({ ...start, walker: pulled, players }, [], 4)
    expect(next.at(-1)!.walker!.does).toBe("off")
    expect(next.at(-1)!.walker!.work).toBeUndefined()
  })

  it("stands there until somebody takes it by the cord, and then follows them", () => {
    const start = pulledOut(MIDDLE, off(MIDDLE, 1, 0))
    expect(hold(start, [], 50).at(-1)!.walker!.place).toEqual(MIDDLE)
    expect(jobIn(start)).toMatchObject({ type: "cord" })
    const taken = hold(start, ["p1"], rules.cordSteps + CONFIG.tapSteps + 2).at(
      -1,
    )!
    expect(hasCord(taken)).toBe(true)
    expect(jobIn(taken)).toBeNull()
    expect(stateOf(taken, world)).toBe(taken)
    const walks = { p1: { ...NO_INPUT, moveX: 1 as const } }
    let now = taken
    for (let i = 0; i < 100; i += 1) now = tick(world, now, walks)
    expect(now.walker!.place.x).toBeGreaterThan(MIDDLE.x + 10 * TILE)
    expect(hasCord(now)).toBe(true)
  })

  it("is back in its place once they have led it into the closet", () => {
    const inside = middleOf(world.rooms[CLOSET].floors[0])
    const start = pulledOut(inFront, inside)
    const led = open({ ...start, walker: { ...start.walker!, by: "p1" } })
    const states = play(led, ({ walker }) => !walker, 300)
    expect(distance(states.at(-2)!.walker!.place, HOME)).toBeLessThan(TILE)
  })

  it("waits at a shut door, and can't be shut in one", () => {
    const inside = middleOf(world.rooms[CLOSET].floors[0])
    const start = pulledOut(inFront, inside)
    const led = { ...start, walker: { ...start.walker!, by: "p1" } }
    const shut = {
      ...led,
      doors: { ...led.doors, [door.id]: false },
    }
    const waits = hold(shut, [], 40).at(-1)!
    expect(roomAt(world, waits.walker!.place)).toBe(HALLWAY)
    const inDoorway = {
      ...open(led),
      walker: { ...led.walker, place: middleOf(door.doorway!) },
    }
    expect(doorTapOf(world, door, inDoorway, CONFIG)).toBeNull()
  })

  it("keeps nobody waiting who would shut the door that it stands in", () => {
    const start = pulledOut(middleOf(door.doorway!), inLobby)
    const { to } = door
    const place = placeOf(world.rooms, to)
    const through = { from: CLOSET, to: to.room, shut: true } as const
    const goesOn = (state: GameState) =>
      walkToGoal(world, open(state), { place, through }, inLobby, CONFIG)
    const { through: left, doors } = goesOn(start)
    expect(left).toBeUndefined()
    expect(doors[door.id]).toBe(true)
    // For somebody they wait, who soon goes on.
    const [player] = start.players
    const { walker: _, ...others } = start
    void _
    const players = [{ ...player, place: middleOf(door.doorway!) }]
    expect(goesOn({ ...others, players }).through).toEqual(through)
  })

  it("is let go of by who leaves it behind, is away, or goes elsewhere", () => {
    const { floors } = world.rooms[HALLWAY]
    const far = { x: floors[0].x + TILE, y: MIDDLE.y }
    for (const place of [far, inLobby]) {
      const start = pulledOut(MIDDLE, place)
      const led = { ...start, walker: { ...start.walker!, by: "p1" } }
      expect(hasCord(hold(led, [], 1).at(-1)!)).toBe(false)
    }
    const start = pulledOut(MIDDLE, off(MIDDLE, 1, 0))
    const led = { ...start, walker: { ...start.walker!, by: "p1" } }
    const gone = { p1: { ...NO_INPUT, away: "briefly" as const } }
    const next = tick(world, led, gone)
    expect(hasCord(next)).toBe(false)
    expect(next.walker).toBeDefined()
  })

  it("is back in its place by the next day, whatever became of it", () => {
    for (const start of [pulledOut(MIDDLE, inLobby), loose(MIDDLE, inLobby)]) {
      const players = start.players.map((each) => ({ ...each, inBed: day }))
      const asleep = tick(world, { ...start, players }, {})
      expect(asleep.walker).toBeUndefined()
      const next = at(start, (day + 1) * DAY + CONFIG.newDay + 1)
      expect(tick(world, next, {}).walker).toBeUndefined()
    }
  })

  it("washes nothing while it is out of its place", () => {
    const dirty = { kind: "carried", by: "p1", is: "used" } as const
    const byIt = { x: HOME.x, y: world.rooms[CLOSET].markers.entrance.y }
    const kindsAt = (state: GameState) =>
      placesForLaundry(world, state, { id: "p1" }, CLOSET, CONFIG).map(
        ({ tap }) => tap.kind,
      )
    const out = pulledOut(MIDDLE, byIt)
    const [linen] = linenIdsOf(world, out, CONFIG)
    const start = { ...out, linen: { [linen]: dirty } }
    expect(kindsAt(start)).not.toContain("washLinen")
    const { walker: _, ...home } = start
    void _
    expect(kindsAt(home)).toContain("washLinen")
  })
})

it("is tried out with guests who are still asleep as it sets off", () => {
  const start = laterDay(world, {
    ...{ seed: 2, players: ["p1", "p2"], event: "walking-washer" },
  })
  const [first] = play(start, ({ walker }) => walker !== undefined).slice(-1)
  expect(stateOf(first, world)).toBe(first)
  expect(first.guests.filter(isAsleep).length).toBeGreaterThan(1)
})
