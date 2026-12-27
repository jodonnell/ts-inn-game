import { describe, expect, it } from "vitest"
import { wayToBed } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { isInReach, isWithin } from "@/src/sim/reach"
import { createGame } from "@/src/sim/state"
import { isStuck, isStuckIn } from "@/src/sim/walking"
import type {
  Door,
  Litter,
  OnWall,
  Point,
  Rect,
  RoomMap,
} from "@/src/sim/world"
import { SIZED_INNS } from "../sizedInns"
import { TILE, spanOf, shared } from "./innRooms"

describe.each(SIZED_INNS)("the inn's floor plan with %s", (_, world) => {
  /** The gap in the wall that a door is in, a tile deep. */
  const doorwayOf = ({ x, y, width, height, facing = "south" }: Door) =>
    ({
      south: { x, y: y - TILE, width, height },
      north: { x, y: y + height, width, height: TILE },
      east: { x: x - TILE, y, width: TILE, height },
      west: { x: x + width, y, width: TILE, height },
    })[facing]

  it("has each door meet the one it leads to, through one wall", () => {
    for (const [name, room] of Object.entries(world.rooms)) {
      for (const door of room.doors) {
        const back = world.rooms[door.to.room].doors.find(
          (each) => each.to.room === name,
        )!
        expect(doorwayOf(door), `${name} to ${door.to.room}`).toEqual(
          doorwayOf(back),
        )
      }
    }
  })

  it("has the guest rooms behind the hallway and in front of it, and the manager's behind the lobby", () => {
    const { hallway, lobby } = world.rooms
    const southOf = (room: RoomMap) =>
      Math.max(...room.floors.map(({ y, height }) => y + height))
    const northOf = (room: RoomMap) =>
      Math.min(...room.floors.map(({ y }) => y))
    const sides = Object.keys(world.guestRooms).map((map) => {
      const room = world.rooms[map]
      if (northOf(hallway) - southOf(room) === TILE) return "behind"
      if (northOf(room) - southOf(hallway) === TILE) return "in front"
      return `${map} is apart`
    })
    // Rooms 1, 3 and 5 behind, and Rooms 2 and 4 in front
    expect(sides.toSorted()).toEqual([
      ...["behind", "behind", "behind", "in front", "in front"],
    ])
    const manager = world.rooms["manager-room"]
    expect(northOf(lobby) - southOf(manager)).toBe(TILE)
  })

  it("has every floor in reach on foot from where players start, with the doors open", () => {
    const step = TILE / 8
    const doors = Object.fromEntries(
      Object.values(world.rooms).flatMap((room) =>
        room.doors.map(({ id }) => [id, true]),
      ),
    )
    const seen = new Set<string>()
    const reached: Point[] = []
    const next: Point[] = [world.playerStarts[0]]
    for (let at = next.pop(); at; at = next.pop()) {
      const key = `${at.x},${at.y}`
      if (seen.has(key)) continue
      seen.add(key)
      if (isStuckIn(world, doors, at, CONFIG)) continue
      reached.push(at)
      for (const by of [step, -step])
        next.push({ x: at.x + by, y: at.y }, { x: at.x, y: at.y + by })
    }
    for (const [name, room] of Object.entries(world.rooms))
      room.floors.forEach((floor, index) => {
        const isReached = reached.some((at) => isWithin(at, floor))
        expect(isReached, `floor ${index + 1} of ${name}`).toBe(true)
      })
  })

  it("has no window that looks into another room, though one may look out on the street", () => {
    for (const [name, room] of Object.entries(world.rooms)) {
      for (const { x, y, facing } of room.windows) {
        // Just past a wall a tile thick
        const out = TILE * 1.5
        const outside =
          facing === "south" ? { x, y: y - out } : { x: x - out, y }
        const into = Object.entries(world.rooms).find(([, other]) =>
          other.floors.some(
            (floor) => floor.kind !== "street" && isWithin(outside, floor),
          ),
        )
        expect(into?.[0], `a window of ${name}`).toBeUndefined()
      }
    }
  })
})

const isSameWall = (one: OnWall, other: OnWall) =>
  one.facing === other.facing &&
  (one.facing === "south" ? one.y === other.y : one.x === other.x)

describe.each(SIZED_INNS)("the inn's windows and lamps with %s", (_, world) => {
  const onWalls = ({ windows, lamps }: (typeof world.rooms)[string]) => [
    ...windows.map((each) => ({ each, span: spanOf(each, each.width) })),
    ...lamps.map((each) => ({ each, span: spanOf(each, 0.3 * TILE) })),
  ]
  /** Each on a wall to the outside: none looks into another room. */
  const OUTSIDE = {
    lobby: ["south", "south", "east"],
    hallway: ["east"],
    "room-3": ["south", "south"],
    // Room 5 is on the other side of its left wall.
    "room-3-bathroom": [],
    "room-1": ["south", "south"],
    // Room 3 is on the other side of its left wall.
    "room-1-bathroom": [],
    "room-5": ["south", "south"],
    "room-5-bathroom": ["east"],
    // The hallway is behind them, and their front walls are never drawn.
    "room-2": [],
    // Room 4 is on the other side of its left wall.
    "room-2-bathroom": [],
    "room-4": [],
    "room-4-bathroom": ["east"],
    "manager-room": ["south"],
    // Between the hallway and the lobby
    "supply-closet": [],
    // It has the closet behind it.
    "lean-to": [],
    // The lobby is behind it,
    passage: [],
    // and it is behind the kitchen.
    kitchen: [],
    bar: [],
    // It is under the inn.
    cellar: [],
    // Outside, with no window of its own
    street: [],
  }
  it.each(Object.entries(world.rooms))("are there in %s", (name, room) => {
    expect(room.windows.map(({ facing }) => facing)).toEqual(
      OUTSIDE[name as keyof typeof OUTSIDE],
    )
    // A bathroom or a closet is small enough for one, the cellar has a bare bulb, and the
    // street has its lamp post.
    const isSmall =
      name.endsWith("-bathroom") ||
      ["supply-closet", "lean-to", world.cellar].includes(name)
    const lamps = isSmall || name === "street" ? 1 : 3
    expect(room.lamps.length).toBeGreaterThanOrEqual(lamps)
  })

  it.each(Object.entries(world.rooms))(
    "hang on a wall, beside a floor, in %s",
    (_, room) => {
      for (const { each, span } of onWalls(room)) {
        const { facing } = each
        const line = facing === "south" ? each.y : each.x
        const isBeside = room.floors.some((floor) =>
          facing === "south"
            ? floor.y === line &&
              floor.x <= span[0] &&
              floor.x + floor.width >= span[1]
            : floor.x === line &&
              floor.y <= span[0] &&
              floor.y + floor.height >= span[1],
        )
        const hasWall = room.walls.some((wall) =>
          facing === "south"
            ? wall.y + wall.height === line &&
              wall.x <= span[0] &&
              wall.x + wall.width >= span[1]
            : wall.x + wall.width === line &&
              wall.y <= span[0] &&
              wall.y + wall.height >= span[1],
        )
        expect([isBeside, hasWall], JSON.stringify(each)).toEqual([true, true])
      }
    },
  )

  it.each(Object.entries(world.rooms))(
    "keep clear of doors, keys and each other in %s",
    (map, room) => {
      const all = onWalls(room)
      const keys = Object.values(world.guestRooms)
        .map(({ keySlot }) => keySlot)
        .filter((slot) => slot.room === map)
      for (const { each, span } of all) {
        if (each.facing === "south") {
          // Lanterns stand to both sides of the front door.
          const atBack = room.doors.filter(
            (door) =>
              (door.facing ?? "south") === "south" &&
              !(room.frontDoor && door.x === room.frontDoor.x),
          )
          for (const { x, width } of [...atBack, ...keys]) {
            expect(shared(span, [x, x + width])).toBeLessThanOrEqual(0)
          }
        }
        for (const other of all) {
          if (other.each === each || other.each.facing !== each.facing) continue
          const sameWall =
            each.facing === "south"
              ? other.each.y === each.y
              : other.each.x === each.x
          if (sameWall) expect(shared(span, other.span)).toBeLessThan(0)
        }
      }
    },
  )

  it("stand by both sides of every bed", () => {
    for (const { lamps, fixtures } of Object.values(world.rooms)) {
      for (const bed of fixtures.filter(({ type }) => type === "bed")) {
        const beside = lamps.filter(({ kind }) => kind === "bedside")
        expect(beside.map(({ y }) => y)).toEqual([bed.y, bed.y])
        const [left, right] = beside.map(({ x }) => x).sort((a, b) => a - b)
        expect(bed.x - left).toBeGreaterThan(0)
        expect(bed.x - left).toBeLessThan(TILE)
        expect(right - bed.x - bed.width).toBeGreaterThan(0)
        expect(right - bed.x - bed.width).toBeLessThan(TILE)
      }
    }
  })
})

describe.each(SIZED_INNS)("the inn's scenery with %s", (_, world) => {
  const rooms = Object.entries(world.rooms)
  const isIn = (inner: Rect, outer: Rect) =>
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  const overlap = (one: Rect, other: Rect) =>
    shared([one.x, one.x + one.width], [other.x, other.x + other.width]) > 0 &&
    shared([one.y, one.y + one.height], [other.y, other.y + other.height]) > 0

  /** Everywhere a thing may lie on the floor of its room: at first, and later. */
  const placesOf = ({ x, y, width, height, landsAt = [] }: Litter): Rect[] =>
    [{ x, y }, ...landsAt].map((at) => ({ x: at.x, y: at.y, width, height }))

  /** What bodies can cover, an eighth of a tile apart, from where doors lead. */
  const bodiesIn = (room: RoomMap): Rect[] => {
    const step = TILE / 8
    const half = CONFIG.playerHalfSize
    const seen = new Map<string, Rect>()
    const next = Object.values(room.markers)
    for (let at = next.pop(); at; at = next.pop()) {
      const { x, y } = at
      if (seen.has(`${x}, ${y}`) || isStuck(at, room, CONFIG)) continue
      const body = { x: x - half, y: y - half, width: 2 * half }
      seen.set(`${x}, ${y}`, { ...body, height: 2 * half })
      next.push({ x: x + step, y }, { x: x - step, y })
      next.push({ x, y: y + step }, { x, y: y - step })
    }
    return [...seen.values()]
  }

  it.each(rooms)("is there in %s", (map, { scenery }) => {
    for (const [list, all] of Object.entries(scenery)) {
      // The cellar has nothing but junk.
      if (map === world.cellar) continue
      // A bathroom has nothing to put things on.
      if (list === "onTop" && map.endsWith("-bathroom")) continue
      // Outside, nothing hangs on the low walls, nor stands on anything.
      if (map === "street" && (list === "onTop" || list === "hanging")) continue
      // A closet is all shelves, with what it holds drawn on them.
      if (map === "supply-closet" && list === "standing") continue
      if (map === "supply-closet" && list === "onTop") continue
      // The lean-to is as bare.
      if (map === "lean-to" && ["standing", "onTop"].includes(list)) continue
      // Nor is there a corner in the kitchen that nobody gets to.
      if (map === "kitchen" && list === "standing") continue
      expect(all.length, list).toBeGreaterThan(0)
    }
  })

  it.each(rooms)("lies and stands on the floor of %s", (_, room) => {
    const { rugs, standing } = room.scenery
    for (const piece of [...rugs, ...standing]) {
      const name = JSON.stringify(piece)
      expect(
        room.floors.some((floor) => isIn(piece, floor)),
        name,
      ).toBe(true)
      for (const solid of [...room.furniture, ...room.fixtures]) {
        // A bed stands on the edge of its rug, and nothing else does.
        if ("type" in solid && solid.type === "bed") continue
        // The low table of a waiting area stands in the middle of one.
        if ("kind" in solid && solid.kind === "table") continue
        expect(overlap(piece, solid), name).toBe(false)
      }
    }
  })

  it.each(Object.keys(world.guestRooms))(
    "has all that can lie on the floor of %s lie in the open, away from its doors",
    (map) => {
      const room = world.rooms[map]
      const { litter, furniture, fixtures, doors, scenery } = room
      const bodies = bodiesIn(room)
      const { x, y } = world.guestRooms[map].guestDestination
      const size = CONFIG.guestSize
      // What they can be reached by
      const guest = {
        ...{ x: x - size / 2, y: y - size, width: size, height: size },
      }
      expect(litter.length).toBeGreaterThan(0)
      const spots = bodies.map(({ x, y, width, height }) => ({
        ...{ x: x + width / 2, y: y + height / 2 },
      }))
      litter.forEach((thing, index) => {
        const places = placesOf(thing)
        const others = [
          ...[...furniture, ...fixtures, ...doors, ...scenery.standing],
          ...litter.slice(index + 1).flatMap(placesOf),
        ]
        for (const place of places) {
          const name = `${thing.id} at ${JSON.stringify(place)}`
          expect(
            room.floors.some((floor) => isIn(place, floor)),
            name,
          ).toBe(true)
          // Small things share places, and only one is ever left in each.
          const isShared = ({ x, y }: Rect) => x === place.x && y === place.y
          // One expectation for all of them, as there are hundreds of thousands
          const under = others.filter(
            (other) => !isShared(other) && overlap(place, other),
          )
          expect(under, name).toEqual([])
          // All of it can be walked over, so nothing stands around it.
          expect(
            spots.some((spot) => isWithin(spot, place)),
            name,
          ).toBe(true)
          // Someone a moment after their friend would go out of the door instead,
          // or start to talk to the guest who lives there.
          const besideOthers = spots.filter(
            (spot) =>
              isInReach(spot, place, CONFIG) &&
              [...doors, guest].some((other) => isInReach(spot, other, CONFIG)),
          )
          expect(besideOthers, name).toEqual([])
        }
      })
    },
  )

  it.each(Object.keys(world.guestRooms))(
    "has nothing land where the guest of %s walks",
    (map) => {
      const room = world.rooms[map]
      const { interiorEntrance, guestDestination, atDesk } =
        world.guestRooms[map]
      const { doors } = createGame(world, { seed: 1, players: [] })
      const from = [interiorEntrance, guestDestination, atDesk!]
      const spots = [
        ...from,
        ...from.map(
          (each) => wayToBed(world, doors, map, each, CONFIG)!.beside,
        ),
      ]
      // As wide as their feet are apart
      const half = TILE / 4
      for (const { id, width, height, landsAt = [] } of room.litter) {
        expect(landsAt.length, id).toBeGreaterThan(1)
        for (const { x, y } of landsAt) {
          const place = { x, y, width, height }
          for (const one of spots)
            for (const other of spots)
              for (let share = 0; share <= 1; share += 1 / 64) {
                const feet = {
                  x: one.x + share * (other.x - one.x) - half,
                  y: one.y + share * (other.y - one.y) - half,
                  ...{ width: 2 * half, height: 2 * half },
                }
                expect(overlap(feet, place), `${id} at ${x}, ${y}`).toBe(false)
              }
        }
      }
    },
  )

  it.each(Object.keys(world.guestRooms))(
    "has a bin in the bedroom of %s, in the open and away from its door",
    (map) => {
      const room = world.rooms[map]
      const { bin, doors, litter, scenery } = room
      expect(bin).toBeDefined()
      const bedroom = room.floors.filter(({ kind }) => kind === "bedroom")
      expect(bedroom.some((floor) => isIn(bin!, floor))).toBe(true)
      const lying = litter.flatMap(placesOf)
      for (const other of [...lying, ...scenery.standing, ...doors]) {
        expect(overlap(bin!, other), JSON.stringify(other)).toBe(false)
      }
      const { x, y } = world.guestRooms[map].guestDestination
      const size = CONFIG.guestSize
      const guest = { x: x - size / 2, y: y - size, width: size, height: size }
      const spots = bodiesIn(room)
        .map(({ x, y, width, height }) => ({
          ...{ x: x + width / 2, y: y + height / 2 },
        }))
        .filter((spot) => isInReach(spot, bin!, CONFIG))
      // Someone can walk up to it, and never opens the door or talks to the
      // guest who lives there instead.
      expect(spots.length).toBeGreaterThan(0)
      for (const spot of spots)
        for (const other of [...doors, guest])
          expect(isInReach(spot, other, CONFIG)).toBe(false)
    },
  )

  describe.each(Object.keys(world.guestRooms))("the desk of %s", (map) => {
    const room = world.rooms[map]
    const { interiorEntrance, guestDestination, atDesk } = world.guestRooms[map]
    const desks = room.furniture.filter(({ kind }) => kind === "writing-desk")
    const chairs = room.furniture.filter(({ kind }) => kind === "desk-chair")
    const isAt = (one: Point, other: Point) =>
      one.x === other.x && one.y === other.y
    /** Where a player can get to on foot from the door to the hallway. */
    const walkable = () => {
      const from = { ...room, markers: { entrance: interiorEntrance } }
      return bodiesIn(from).map(({ x, y }) => ({
        x: x + CONFIG.playerHalfSize,
        y: y + CONFIG.playerHalfSize,
      }))
    }

    it("has a chair drawn up to it, both in the bedroom and in nothing's way", () => {
      expect([desks.length, chairs.length]).toEqual([1, 1])
      const [[desk], [chair]] = [desks, chairs]
      // To its right, where the camera sees who sits there
      expect(chair.x).toBe(desk.x + desk.width)
      expect(chair.y).toBeGreaterThanOrEqual(desk.y)
      expect(chair.y + chair.height).toBeLessThanOrEqual(desk.y + desk.height)
      for (const piece of [desk, chair]) {
        expect(room.floors.some((floor) => isIn(piece, floor))).toBe(true)
        const others = [
          ...[...room.furniture, ...room.fixtures, ...room.doors],
          ...[...room.litter.flatMap(placesOf), ...room.scenery.standing],
        ].filter((other) => other !== piece)
        for (const other of others)
          expect(overlap(piece, other), JSON.stringify(other)).toBe(false)
      }
    })

    it("has a spot right beside the chair, to sit down from", () => {
      expect(atDesk).toBeDefined()
      const [chair] = chairs
      const gap = atDesk!.x - CONFIG.playerHalfSize - (chair.x + chair.width)
      expect(gap).toBeGreaterThan(0)
      expect(gap).toBeLessThan(TILE / 3)
      expect(atDesk!.y).toBeGreaterThan(chair.y)
      expect(atDesk!.y).toBeLessThan(chair.y + chair.height)
      const isNear = walkable().some(
        ({ x, y }) =>
          Math.max(Math.abs(x - atDesk!.x), Math.abs(y - atDesk!.y)) <=
          TILE / 8,
      )
      expect(isNear).toBe(true)
    })

    it("is, like all else, off the straight ways of guests between the door, their spot, the bathroom, the bed and it", () => {
      const doors = { ...createGame(world, { seed: 1, players: [] }).doors }
      const beside = [interiorEntrance, atDesk!].map(
        (from) => wayToBed(world, doors, map, from, CONFIG)!.beside,
      )
      const toBathroom = room.markers["bathroom-door"]
      const spots = [
        ...[interiorEntrance, guestDestination, toBathroom, atDesk!],
        ...beside,
      ]
      for (const from of spots) {
        for (const to of spots) {
          if (isAt(from, to)) continue
          for (let share = 0; share <= 1; share += 1 / 64) {
            const at = {
              x: from.x + share * (to.x - from.x),
              y: from.y + share * (to.y - from.y),
            }
            const way = `${JSON.stringify(from)} to ${JSON.stringify(to)}`
            expect(isStuck(at, room, CONFIG), way).toBe(false)
          }
        }
      }
    })

    it("leaves every job in reach, and no pocket for anyone to be stuck in", () => {
      const spots = walkable()
      const known = new Set(spots.map(({ x, y }) => `${x}, ${y}`))
      for (const job of [
        ...[...room.fixtures, ...room.litter.flatMap(placesOf)],
        room.bin!,
      ])
        expect(
          spots.some((spot) => isInReach(spot, job, CONFIG)),
          JSON.stringify(job),
        ).toBe(true)
      const [floor] = room.floors
      const step = TILE / 8
      // The same grid of spots as theirs
      const start = (from: number, by: number) => by + ((from - by) % step)
      for (
        let x = start(interiorEntrance.x, floor.x);
        x < floor.x + floor.width;
        x += step
      )
        for (
          let y = start(interiorEntrance.y, floor.y);
          y < floor.y + floor.height;
          y += step
        )
          if (!isStuck({ x, y }, room, CONFIG))
            expect(known.has(`${x}, ${y}`), `${x}, ${y}`).toBe(true)
    })
  })

  it.each(rooms)("stands only where nobody can walk in %s", (_, room) => {
    const bodies = bodiesIn(room)
    expect(bodies.length).toBeGreaterThan(50)
    const { standing } = room.scenery
    standing.forEach((piece, index) => {
      const name = JSON.stringify(piece)
      expect(
        bodies.some((body) => overlap(piece, body)),
        name,
      ).toBe(false)
      for (const other of standing.slice(index + 1)) {
        expect(overlap(piece, other), name).toBe(false)
      }
      for (const door of room.doors) {
        expect(overlap(piece, door), name).toBe(false)
      }
    })
  })

  it.each(rooms)(
    "hangs on free stretches of the walls of %s",
    (map, { y: top, scenery, floors, doors, lamps, windows }) => {
      /** To each side of a door, for its frame. */
      const frame = 0.2 * TILE
      const ofDoors = doors.map(({ x, y, width }) => ({
        ...({ x: x + width / 2, y, facing: "south" } as const),
        width: 1.3 * TILE + 2 * frame,
      }))
      const keys = Object.values(world.guestRooms)
        .map(({ keySlot }) => keySlot)
        .filter((slot) => slot.room === map)
      const ofKeys = keys.map(({ x, width }) => ({
        ...({ x: x + width / 2, y: top + 6 * TILE, facing: "south" } as const),
        width: 1.2 * TILE,
      }))
      const taken = [
        ...[...ofDoors, ...ofKeys],
        ...lamps.map((lamp) => ({ ...lamp, width: 0.2 * TILE })),
      ]
      scenery.hanging.forEach((piece, index) => {
        const name = JSON.stringify(piece)
        const span = spanOf(piece, piece.width)
        const [line, along] = piece.facing === "south" ? "yx" : "xy"
        expect(
          floors.some((floor) => {
            const start = floor[along as "x"]
            const end = start + (along === "x" ? floor.width : floor.height)
            const isBeside = floor[line as "x"] === piece[line as "x"]
            return isBeside && start <= span[0] && end >= span[1]
          }),
          name,
        ).toBe(true)
        // Curtains belong to a window, and go to both sides of it.
        const isAtWindow = ["curtains", "valance"].includes(piece.kind)
        if (isAtWindow) {
          const ofThis = windows.filter(
            ({ x, y, width }) =>
              x === piece.x && y === piece.y && width < piece.width,
          )
          expect(ofThis, name).toHaveLength(1)
        }
        const others = [
          ...[...taken, ...scenery.hanging.slice(index + 1)],
          ...(isAtWindow ? [] : windows),
        ]
        for (const other of others) {
          if (!isSameWall(piece, other)) continue
          const both = shared(span, spanOf(other, other.width))
          expect(both, `${name} and ${JSON.stringify(other)}`).toBeLessThan(0)
        }
      })
    },
  )

  it.each(rooms)("stands on furniture of %s", (_, room) => {
    const { onTop, standing } = room.scenery
    for (const { x, y, kind } of onTop) {
      const under = [...room.furniture, ...standing].filter((piece) =>
        isIn({ x, y, width: 0, height: 0 }, piece),
      )
      expect(under, kind).toHaveLength(1)
    }
  })
})
