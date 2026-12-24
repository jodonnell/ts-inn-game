import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { stepMouse } from "@/src/sim/scurrying"
import { createGame, type GameState, type Mouse } from "@/src/sim/state"
import {
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"

const { rooms, guestRooms } = innWorld
const ROOM = "room-3"
const TILE = CONFIG.unitsPerTile
const SECOND = CONFIG.stepsPerSecond
const { frightTiles } = CONFIG.mouse

const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
const FAR = game.players[1].place
const doorOf = (room: string, other: string) =>
  rooms[room].doors.find(({ to }) => to.room === other)!
const DOOR = doorOf(ROOM, "hallway")
const withOpen = (...ids: readonly string[]) => ({
  ...game.doors,
  ...Object.fromEntries(ids.map((id) => [id, true])),
})
const mouseAt = (place: Place, seed = 1): Mouse => ({
  ...{ place, random: seed, sits: 1 },
})
/** With Ann at a place, or on her way after the mouse. */
const around = (
  place: Place = FAR,
  doors = game.doors,
): Pick<GameState, "players" | "doors"> => ({
  players: [{ id: "ann", place }, game.players[1]],
  doors,
})
const step = (
  mouse: Mouse,
  state: ReturnType<typeof around>,
  world = innWorld,
) => stepMouse(world as World, state, mouse, CONFIG)
/** Every state of the mouse for so many steps, or until it is gone. */
const run = (start: Mouse, state: ReturnType<typeof around>, steps: number) => {
  const all = [start]
  for (let i = 0; i < steps; i += 1) {
    const next = step(all.at(-1)!, state)
    if (!next) break
    all.push(next)
  }
  return all
}
const far = (one: Place, other: Place) =>
  Math.hypot(one.x - other.x, one.y - other.y)
const isIn = ({ x, y }: Place, { width, height, ...from }: Rect) =>
  x > from.x && x < from.x + width && y > from.y && y < from.y + height
const roomOf = ({ place }: Mouse) => roomAt(innWorld, place)

/** Spots of its floor that nothing stands on, all over a room. */
const spotsIn = (room: string): Place[] => {
  const { floors, furniture, fixtures } = rooms[room]
  const spots = floors.flatMap(({ x, y, width, height }) =>
    [0.1, 0.3, 0.5, 0.7, 0.9].flatMap((across) =>
      [0.1, 0.3, 0.5, 0.7, 0.9].map((down) => ({
        x: Math.round(x + across * width),
        y: Math.round(y + down * height),
      })),
    ),
  )
  return spots.filter(
    (spot) => ![...furniture, ...fixtures].some((thing) => isIn(spot, thing)),
  )
}
const MIDDLE = middleOf(rooms[ROOM].floors[0])
const start = mouseAt(guestRooms[ROOM].guestDestination)

describe("a mouse with nobody near", () => {
  const alone = run(start, around(), 60 * SECOND)

  it("runs and sits by turns, and stays in its room, though the door is open", () => {
    const open = run(start, around(FAR, withOpen(DOOR.id)), 60 * SECOND)
    for (const all of [alone, open]) {
      expect(new Set(all.map(roomOf))).toEqual(new Set([ROOM]))
      expect(all.some(({ way }) => way)).toBe(true)
      const sits = all.filter(
        (each, i) => i > 0 && each.place === all[i - 1].place,
      )
      expect(sits.length).toBeGreaterThan(all.length / 10)
      expect(sits.length).toBeLessThan(all.length * 0.9)
    }
  })

  it("gets about, and never goes through what stands in the room", () => {
    const { furniture, fixtures, walls } = rooms[ROOM]
    for (const { place } of alone) {
      expect(Number.isInteger(place.x) && Number.isInteger(place.y)).toBe(true)
      for (const thing of [...furniture, ...fixtures, ...walls])
        expect(isIn(place, thing)).toBe(false)
    }
    const most = Math.max(...alone.map(({ place }) => far(place, start.place)))
    expect(most).toBeGreaterThan(4 * TILE)
  })

  it("does the same again from the same random number, and else from another", () => {
    expect(run(start, around(), 5 * SECOND)).toEqual(
      alone.slice(0, 5 * SECOND + 1),
    )
    const other = run({ ...start, random: 2 }, around(), 5 * SECOND)
    expect(other.at(-1)!.place).not.toEqual(alone[5 * SECOND].place)
  })
})

describe("a mouse that a player comes near", () => {
  /** Beside the mouse, on the side of the middle of the room */
  const beside = (place: Place): Place => ({
    x: place.x + Math.sign(MIDDLE.x - place.x) * TILE,
    y: place.y + Math.sign(MIDDLE.y - place.y) * TILE,
  })

  it("runs away from them, also out of every corner", () => {
    for (const spot of spotsIn(ROOM)) {
      const state = around(beside(spot))
      const all = run(mouseAt(spot), state, SECOND)
      const end = Math.max(
        ...all.map(({ place }) => far(place, state.players[0].place)),
      )
      expect(all[1].flees).toBe(true)
      expect(end).toBeGreaterThan(2 * far(spot, state.players[0].place))
    }
  })

  it("isn't frightened by who is far, behind a wall, away or in bed", () => {
    const hallway = middleOf(doorOf("hallway", ROOM))
    const byDoor = mouseAt(middleOf(DOOR))
    expect(far(byDoor.place, hallway)).toBeLessThan(frightTiles * TILE)
    expect(step(byDoor, around(hallway))!.flees).toBeUndefined()
    expect(step(byDoor, around(hallway, withOpen(DOOR.id)))!.flees).toBe(true)
    for (const change of [{ away: true }, { inBed: 0 }] as const) {
      const { doors, players } = around(start.place)
      const [ann, bob] = players
      const state = { doors, players: [{ ...ann, ...change }, bob] }
      expect(step(start, state)!.flees).toBeUndefined()
    }
  })

  it("sits still for a moment after each run, for them to catch up", () => {
    let mouse = start
    let sat = 0
    let mostSat = 0
    for (let i = 0; i < 20 * SECOND; i += 1) {
      // They are right behind it all the time.
      mouse = step(mouse, around(mouse.place))!
      sat = mouse.way ? 0 : sat + 1
      mostSat = Math.max(mostSat, sat)
      expect(mostSat).toBeLessThan(SECOND)
    }
    expect(mostSat).toBeGreaterThan(SECOND / 5)
  })
})

describe("a mouse and doors", () => {
  /** On the other side of it from a door */
  const drivenTo = (room: string, other: string) => {
    const door = doorOf(room, other)
    const at = rooms[room].markers
    const back = rooms[other].doors.find(({ to }) => to.room === room)!
    const inside = at[back.to.marker]
    const middle = middleOf(door)
    const way = { x: inside.x - middle.x, y: inside.y - middle.y }
    const long = Math.hypot(way.x, way.y) || 1
    const behind = {
      x: Math.round(inside.x + (way.x / long) * 1.5 * TILE),
      y: Math.round(inside.y + (way.y / long) * 1.5 * TILE),
    }
    return { door, inside, behind }
  }

  it("goes out through one that is open as it is driven to it, but not if it is shut", () => {
    const { door, inside, behind } = drivenTo(ROOM, "hallway")
    const mice = Array.from({ length: 20 }, (_, seed) => mouseAt(inside, seed))
    // Now and then one would rather run past a player, and stay.
    const out = mice.filter((mouse) =>
      run(mouse, around(behind, withOpen(door.id)), 2 * SECOND)
        .map(roomOf)
        .includes("hallway"),
    )
    expect(out.length).toBeGreaterThan(mice.length / 2)
    for (const mouse of mice.slice(0, 5)) {
      const kept = run(mouse, around(behind), 10 * SECOND)
      expect(new Set(kept.map(roomOf))).toEqual(new Set([ROOM]))
    }
  })

  it("isn't shut in one: it slips out on either side", () => {
    const { door, inside, behind } = drivenTo(ROOM, "hallway")
    const open = around(behind, withOpen(door.id))
    const inDoorway = run(mouseAt(inside), open, SECOND).filter(({ place }) =>
      isIn(place, door.doorway!),
    )
    expect(inDoorway.length).toBeGreaterThan(0)
    for (const mouse of inDoorway) {
      const after = run(mouse, around(FAR), 2)
      expect(isIn(after.at(-1)!.place, door.doorway!)).toBe(false)
    }
  })

  it("runs off along the street once it is out of the front door, for good", () => {
    const { door, inside, behind } = drivenTo("lobby", "street")
    const state = around(behind, withOpen(door.id))
    const all = run(mouseAt(inside), state, 20 * SECOND)
    expect(roomOf(all.at(-1)!)).toBe("street")
    expect(all.length).toBeLessThan(8 * SECOND)
    expect(step(all.at(-1)!, state)).toBeNull()
    // It is seen to run there first, and nobody in its way turns it back.
    const outside = all.filter((mouse) => roomOf(mouse) === "street")
    expect(outside.length).toBeGreaterThan(SECOND / 2)
    const { place } = outside[0]
    const inWay = {
      x: (place.x + innWorld.wayOut!.x) / 2,
      y: innWorld.wayOut!.y,
    }
    const past = run(
      outside[0],
      { ...state, players: around(inWay).players },
      20 * SECOND,
    )
    expect(new Set(past.map(roomOf))).toEqual(new Set(["street"]))
    expect(past.length).toBeLessThan(8 * SECOND)
  })
})
