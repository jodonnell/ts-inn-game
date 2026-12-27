import { describe, expect, it } from "vitest"
import { isAsleep, wayToDesk } from "@/src/sim/beds"
import { readSave, writeSave } from "@/src/save/format"
import { newcomer } from "@/src/sim/arrivals"
import { CONFIG } from "@/src/sim/config"
import { innPlan, innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Mud } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { box, findRoom, roomAt, type Place, type World } from "@/src/sim/world"
import { fitting } from "../sim/tired"
import { buildWorld } from "@/src/sim/buildWorld"

/*
 * A save keeps places by room, and the room may have changed by the time it is
 * read: something may stand where somebody stood, or a wall be where they were.
 * Nobody opens a save stuck, and mud on nothing is gone.
 */

const TILE = CONFIG.unitsPerTile

const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })

const open = (text: string, world: World = innWorld) => {
  const read = readSave(text, { world })
  if (!read.ok) throw new Error(`It doesn't open: ${read.problem}`)
  return read.state
}

const distance = (one: Place, other: Place) =>
  Math.hypot(one.x - other.x, one.y - other.y)

/**
 * A spot in the middle of a tile on a room's floor, where anybody can stand,
 * and far enough from its markers that a piece of furniture a tile wide there
 * leaves room at all of them.
 */
const spotIn = (room: string): Place => {
  const { floors, markers } = innWorld.rooms[room]
  const isFarFromMarkers = (spot: Place) =>
    Object.values(markers).every(
      (marker) =>
        Math.max(Math.abs(marker.x - spot.x), Math.abs(marker.y - spot.y)) >
        2 * TILE,
    )
  for (const floor of floors) {
    for (let x = floor.x + TILE / 2; x < floor.x + floor.width; x += TILE) {
      for (let y = floor.y + TILE / 2; y < floor.y + floor.height; y += TILE) {
        const spot = { x, y }
        if (
          roomAt(innWorld, spot) === room &&
          !isStuck(spot, innWorld.rooms[room], CONFIG) &&
          isFarFromMarkers(spot)
        ) {
          return spot
        }
      }
    }
  }
  throw new Error(`No spot in ${room}`)
}

/** The inn as it is, with a table a tile wide on each of these spots. */
const innWithTablesOn = (...spots: Place[]): World =>
  buildWorld({
    ...innPlan,
    rooms: Object.fromEntries(
      Object.entries(innPlan.rooms).map(([name, plan]) => {
        const here = spots.filter((spot) => roomAt(innWorld, spot) === name)
        const tables = here.map(({ x, y }) => ({
          ...box(x / TILE - plan.at.x - 0.5, y / TILE - plan.at.y - 0.5, 1, 1),
          kind: "table" as const,
        }))
        return [name, { ...plan, furniture: [...plan.furniture, ...tables] }]
      }),
    ),
  })

/** As far as somebody is moved off a table a tile wide that is where they stood. */
const JUST_CLEAR = TILE / 2 + CONFIG.playerHalfSize + TILE / 4

const lobby = spotIn("lobby")
const hallway = spotIn("hallway")

/** The game with its players on these spots, in their order. */
const withPlayersOn = (...spots: Place[]): GameState => ({
  ...game,
  players: game.players.map((player, index) => ({
    ...player,
    place: spots[index] ?? player.place,
  })),
})

/** Whether somebody here is in this room and can stand there. */
const canStand = (world: World, room: string, place: Place) =>
  roomAt(world, place) === room && !isStuck(place, world.rooms[room], CONFIG)

describe("a game read into an inn with a new table where somebody stood", () => {
  it("has whoever was alone put just clear of it, in the same room, and all else as it was", () => {
    const alone = createGame(innWorld, { seed: 1, players: ["ann"] })
    const state = { ...alone, players: [{ id: "ann", place: lobby }] }
    const world = innWithTablesOn(lobby)
    expect(isStuck(lobby, world.rooms.lobby, CONFIG)).toBe(true)
    const read = open(writeSave(state), world)
    const [{ place }] = read.players
    expect(canStand(world, "lobby", place)).toBe(true)
    expect(distance(place, lobby)).toBeLessThan(JUST_CLEAR)
    expect({ ...read, players: [] }).toEqual({ ...state, players: [] })
  })

  it("has two players in different rooms each put clear of theirs, in their own room", () => {
    const world = innWithTablesOn(lobby, hallway)
    const [ann, bob] = open(
      writeSave(withPlayersOn(lobby, hallway)),
      world,
    ).players
    expect(canStand(world, "lobby", ann.place)).toBe(true)
    expect(distance(ann.place, lobby)).toBeLessThan(JUST_CLEAR)
    expect(canStand(world, "hallway", bob.place)).toBe(true)
    expect(distance(bob.place, hallway)).toBeLessThan(JUST_CLEAR)
  })

  it("moves only the one of two players who is stuck", () => {
    const world = innWithTablesOn(lobby)
    const [ann, bob] = open(
      writeSave(withPlayersOn(lobby, hallway)),
      world,
    ).players
    expect(canStand(world, "lobby", ann.place)).toBe(true)
    expect(bob.place).toEqual(hallway)
  })

  it("puts two who stood on the same spot on the same spot, as nobody keeps others apart", () => {
    const world = innWithTablesOn(lobby)
    const [ann, bob] = open(
      writeSave(withPlayersOn(lobby, lobby)),
      world,
    ).players
    expect(canStand(world, "lobby", ann.place)).toBe(true)
    expect(bob.place).toEqual(ann.place)
  })
})

describe("somebody in a doorway", () => {
  const door = innWorld.rooms.lobby.doors.find(
    ({ to }) => to.room === "hallway",
  )!
  const doorway = door.doorway!
  const middle = {
    x: doorway.x + doorway.width / 2,
    y: doorway.y + doorway.height / 2,
  }
  // Just across the middle, on the other half of the doorway
  const across =
    doorway.width < doorway.height
      ? { ...middle, x: middle.x - 1 }
      : { ...middle, y: middle.y - 1 }
  const inDoorway = (isOpen: boolean): GameState => ({
    ...withPlayersOn(middle, across),
    doors: { ...game.doors, [door.id]: isOpen },
  })
  const rooms = [roomAt(innWorld, middle), roomAt(innWorld, across)]

  it("of an open door is left where they are, on either side, and the save is written as it was", () => {
    expect(new Set(rooms)).toEqual(new Set(["lobby", "hallway"]))
    const text = writeSave(inDoorway(true))
    const read = open(text)
    expect(read).toEqual(inDoorway(true))
    expect(writeSave(read)).toBe(text)
  })

  it("of a door that is closed in the save is put on the floor of their own room", () => {
    const [ann, bob] = open(writeSave(inDoorway(false))).players
    expect(canStand(innWorld, rooms[0], ann.place)).toBe(true)
    expect(canStand(innWorld, rooms[1], bob.place)).toBe(true)
    for (const { place } of [ann, bob]) {
      expect(distance(place, middle)).toBeLessThan(2 * TILE)
    }
  })
})

/** A patch of mud of the size there is, with its middle here. */
const mudOn = (id: string, { x, y }: Place): Mud => {
  const { width, height } = CONFIG.mudPatch
  return { id, width, height, work: 0, x: x - width / 2, y: y - height / 2 }
}

describe("mud on nothing", () => {
  it("is gone where a new table stands, and other mud is kept", () => {
    const state = {
      ...game,
      mud: [mudOn("mud-1", lobby), mudOn("mud-2", hallway)],
    }
    const read = open(writeSave(state), innWithTablesOn(lobby))
    expect(read.mud).toEqual([mudOn("mud-2", hallway)])
  })
})

describe("a room that was bigger when the game was saved", () => {
  // The first room, and a spot above it, where no room is
  const [name, room] = Object.entries(innWorld.rooms).toSorted(
    ([, one], [, other]) => one.y - other.y,
  )[0]
  const above = { x: room.width / 2, y: -2 * TILE }
  const saveWith = (change: (kept: Record<string, unknown>) => object) => {
    const saved = JSON.parse(writeSave(game)) as {
      state: Record<string, unknown>
    }
    return JSON.stringify({ ...saved, state: change(saved.state) })
  }

  it("has nobody and no mud of it in the inn now", () => {
    expect(
      findRoom(innWorld, { x: room.x + above.x, y: room.y + above.y }),
    ).toBeUndefined()
  })

  it("has who was in what is gone of it put on its nearest floor", () => {
    const text = saveWith(({ players, ...state }) => ({
      ...state,
      players: (players as object[]).map((player, index) =>
        index === 0 ? { ...player, place: { room: name, ...above } } : player,
      ),
    }))
    const [ann, bob] = open(text).players
    expect(canStand(innWorld, name, ann.place)).toBe(true)
    expect(bob).toEqual(game.players[1])
  })

  /** A save with a patch there, as a row: its id, place and room, and what is unusual. */
  const saveWithMud = (id: string, unusual: object) =>
    saveWith((state) => ({
      ...state,
      mud: [[id, above.x, above.y, name, unusual]],
    }))

  it("drops mud that was in what is gone of it", () => {
    expect(open(saveWithMud("mud-1", {})).mud).toEqual([])
  })

  const { width, height } = CONFIG.mudPatch
  it.each<[string, string, object]>([
    ["no size", "mud-1", { width: "wide" }],
    ["no width", "mud-1", { width: 0 }],
    ["more width than a patch has", "mud-1", { width: width + 1 }],
    ["more height than a patch has", "mud-1", { height: height + 1 }],
    ["work below none", "mud-1", { work: -1 }],
    ["all the work it takes", "mud-1", { work: CONFIG.mudWorkSteps }],
    ["a field it doesn't know", "mud-1", { wet: true }],
    ["no id", "", {}],
  ])("still refuses mud there with %s as damaged", (_, id, unusual) => {
    expect(readSave(saveWithMud(id, unusual))).toEqual({
      ok: false,
      problem: "damaged",
    })
  })

  it("comes back at once from somebody far out of the inn, put in their room", () => {
    const far = 2 ** 40
    const text = saveWith(({ players, ...state }) => ({
      ...state,
      players: (players as object[]).map((player, index) =>
        index === 0
          ? { ...player, place: { room: "lobby", x: far, y: far } }
          : player,
      ),
    }))
    const start = performance.now()
    const [ann] = open(text).players
    expect(performance.now() - start).toBeLessThan(1000)
    expect(canStand(innWorld, "lobby", ann.place)).toBe(true)
  })
})

describe("a game read into an inn whose doors have changed", () => {
  /** A save of the game, with its doors changed in the text. */
  const savedWithDoors = (
    state: GameState,
    change: (doors: Record<string, boolean>) => Record<string, boolean>,
  ) => {
    const saved = JSON.parse(writeSave(state)) as {
      state: { doors: Record<string, boolean> }
    }
    saved.state.doors = change(saved.state.doors)
    return JSON.stringify(saved)
  }
  const [newDoor, openDoor] = Object.keys(game.doors)

  it("has a door it didn't have shut, one there is no more gone, and the rest as they were", () => {
    const state = { ...game, doors: { ...game.doors, [openDoor]: true } }
    const text = savedWithDoors(state, ({ [newDoor]: _, ...rest }) => {
      void _
      return { ...rest, "attic/hallway": true }
    })
    expect(open(text).doors).toEqual(state.doors)
  })
})

it("keeps whoever is in bed there, asleep or sitting up as they were woken", () => {
  const sleepers = game.guests.filter(isAsleep)
  expect(sleepers.length).toBeGreaterThan(1)
  const [{ doing: _, ...first }, ...others] = sleepers
  void _
  const upset = fitting({ ...first, doing: { upset: 3 }, woken: 1 })
  const guests = [upset, ...others]
  expect(open(writeSave({ ...game, guests })).guests).toEqual(guests)
  // And whoever sits at their desk
  const { down } = wayToDesk(innWorld, first.room!)!
  const up = fitting({ ...first, doing: "working", place: down })
  const working = [up, ...others]
  expect(open(writeSave({ ...game, guests: working })).guests).toEqual(working)
})

it("keeps whoever waits at the end of a long row at the desk, close to the wall", () => {
  const { desk } = innWorld
  const inRow = Array.from({ length: 50 }, (_, index) => ({
    ...desk,
    x: desk.x + index * CONFIG.guestSize,
  }))
  const place = inRow.find(
    (spot) => !canStand(innWorld, roomAt(innWorld, desk), spot),
  )!
  expect(findRoom(innWorld, place)).toBe(roomAt(innWorld, desk))
  const { guest } = newcomer(place, game, CONFIG)
  for (const plan of ["comeIn", "wait"] as const) {
    const guests = [...game.guests, { ...guest, plan }]
    const [, ...due] = game.arrivals.due
    const arrivals = { ...game.arrivals, came: 1, due }
    const state = { ...game, guests, arrivals }
    expect(open(writeSave(state)).guests).toEqual(guests)
  }
})
