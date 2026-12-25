import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { closetOf, hallwayOf, spotOfWasher } from "@/src/sim/washer"
import { distance, middleOf, roomAt, type Place } from "@/src/sim/world"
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
    troubles: { random: 1, day, washerAt },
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
