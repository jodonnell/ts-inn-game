import { describe, expect, it } from "vitest"
import {
  guestRoomDefinitions,
  guestRoomMaps,
  resolveGuestRooms,
} from "@/src/old/game/roomContent"
import { KEY_RACK } from "@/src/old/game/keys"
import { createRoomState } from "@/src/old/game/roomState"
import {
  extractCollisionWalls,
  extractFixturePlacements,
  extractTeleportZones,
  findSpawnPoint,
} from "@/src/old/maps/tiled"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import type { OnWall, Point, Rect, RoomMap } from "@/src/sim/world"

describe("the inn", () => {
  it("has a hallway with a door to each room, the manager's beside the desk", () => {
    const { markers, doors } = innWorld.maps.hallway
    expect(markers).toEqual({
      "room-1-door": { x: 12800, y: 25600 },
      "room-2-door": { x: 38400, y: 25600 },
      "manager-room-door": { x: 64000, y: 25600 },
      desk: { x: 54400, y: 25600 },
    })
    expect(doors.map(({ x, to }) => [x, to])).toEqual([
      [9600, { map: "room-1", marker: "entrance" }],
      [35200, { map: "room-2", marker: "entrance" }],
      [60800, { map: "manager-room", marker: "entrance" }],
    ])
  })

  it("starts with two made beds, and a leak in room 2", () => {
    const fixtures = Object.entries(innWorld.maps).flatMap(([map, room]) =>
      room.fixtures.map((fixture) => [
        map,
        fixture.id,
        fixture.type,
        fixture.workSteps,
        fixture.startsDone,
      ]),
    )
    expect(fixtures).toEqual([
      ["room-1", "bed-1", "bed", 80, true],
      ["room-2", "bed-2", "bed", 80, true],
      ["room-2", "leak-1", "leak", 160, false],
    ])
  })
})

const sizeOf = ({ floors }: RoomMap) =>
  floors.reduce((sum, { width, height }) => sum + width * height, 0)

describe("the manager's room", () => {
  const room = innWorld.maps["manager-room"]

  it("opens straight into the hallway, beside the desk", () => {
    expect(room.doors.map(({ to }) => to)).toEqual([
      { map: "hallway", marker: "manager-room-door" },
    ])
  })

  it("is smaller than a guest room", () => {
    expect(sizeOf(room)).toBeLessThan(sizeOf(innWorld.maps["room-1"]) / 1.5)
  })

  it("is where every player starts, with room between them", () => {
    const { playerStarts } = innWorld
    expect(playerStarts.length).toBeGreaterThanOrEqual(4)
    const body = 2 * CONFIG.playerHalfSize
    playerStarts.forEach(({ map, x, y }, index) => {
      expect(map).toBe("manager-room")
      for (const other of playerStarts.slice(index + 1)) {
        const apart = Math.max(Math.abs(x - other.x), Math.abs(y - other.y))
        expect(apart).toBeGreaterThan(body)
      }
    })
  })

  it.each([
    ["first", "bed", 0],
    ["second", "daybed", 1],
  ])("has the %s player start right beside a %s", (_, kind, index) => {
    const { x, y } = innWorld.playerStarts[index]
    const place = room.furniture.find((piece) => piece.kind === kind)!
    // On its east side, where they get up from it
    const gap = x - CONFIG.playerHalfSize - (place.x + place.width)
    expect(gap).toBeGreaterThan(0)
    expect(gap).toBeLessThan(CONFIG.unitsPerTile / 4)
    expect(y).toBeGreaterThan(place.y)
    expect(y).toBeLessThan(place.y + place.height)
  })

  it("is no guest room, and has no key and no work in it", () => {
    expect(Object.keys(innWorld.guestRooms)).toEqual(["room-1", "room-2"])
    expect(room.fixtures).toEqual([])
  })
})

const TILE = CONFIG.unitsPerTile
const rooms = Object.entries(innWorld.maps)

/** What something covers along its wall, from where to where. */
const spanOf = ({ x, y, facing }: OnWall, width: number) => {
  const middle = facing === "south" ? x : y
  return [middle - width / 2, middle + width / 2] as const
}
const shared = (one: readonly number[], other: readonly number[]) =>
  Math.min(one[1], other[1]) - Math.max(one[0], other[0])
const isSameWall = (one: OnWall, other: OnWall) =>
  one.facing === other.facing &&
  (one.facing === "south" ? one.y === other.y : one.x === other.x)

describe("the inn's windows and lamps", () => {
  const onWalls = ({ windows, lamps }: (typeof innWorld.maps)[string]) => [
    ...windows.map((each) => ({ each, span: spanOf(each, each.width) })),
    ...lamps.map((each) => ({ each, span: spanOf(each, 0.3 * TILE) })),
  ]
  it.each(Object.entries(innWorld.maps))("are there in %s", (_, room) => {
    expect(room.windows.map(({ facing }) => facing)).toEqual(
      expect.arrayContaining(["south", "east"]),
    )
    expect(room.lamps.length).toBeGreaterThan(2)
  })

  it.each(Object.entries(innWorld.maps))(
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

  it.each(Object.entries(innWorld.maps))(
    "keep clear of doors, keys and each other in %s",
    (map, room) => {
      const all = onWalls(room)
      const keys = Object.values(innWorld.guestRooms)
        .map(({ keySlot }) => keySlot)
        .filter((slot) => slot.map === map)
      for (const { each, span } of all) {
        if (each.facing === "south") {
          for (const { x, width } of [...room.doors, ...keys]) {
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
    for (const { lamps, fixtures } of Object.values(innWorld.maps)) {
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

describe("the inn's scenery", () => {
  const isIn = (inner: Rect, outer: Rect) =>
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  const overlap = (one: Rect, other: Rect) =>
    shared([one.x, one.x + one.width], [other.x, other.x + other.width]) > 0 &&
    shared([one.y, one.y + one.height], [other.y, other.y + other.height]) > 0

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

  it.each(rooms)("is there in %s", (_, { scenery }) => {
    for (const list of Object.values(scenery)) {
      expect(list.length).toBeGreaterThan(0)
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
        // A bed stands on the edge of its rug, but water shows best on boards.
        if ("type" in solid && solid.type === "bed") continue
        expect(overlap(piece, solid), name).toBe(false)
      }
    }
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
    (map, { scenery, floors, doors, lamps, windows }) => {
      /** To each side of a door, for its frame. */
      const frame = 0.2 * TILE
      const ofDoors = doors.map(({ x, y, width }) => ({
        ...({ x: x + width / 2, y, facing: "south" } as const),
        width: 1.3 * TILE + 2 * frame,
      }))
      const keys = Object.values(innWorld.guestRooms)
        .map(({ keySlot }) => keySlot)
        .filter((slot) => slot.map === map)
      const ofKeys = keys.map(({ x, width }) => ({
        ...({ x: x + width / 2, y: 6 * TILE, facing: "south" } as const),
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

/*
 * The old game's rooms, read from its map files. This goes when it does (5.1).
 */
describe("the inn's layout compared with the old game's", () => {
  const OLD_MAPS = { hallway: "hallway", "room-1": "room", "room-2": "room1" }
  const managersRoom = {
    map: "manager-room",
    arrival: innWorld.maps["manager-room"].markers.entrance,
  }
  const newMapOf = (oldMap: string) =>
    Object.entries(OLD_MAPS).find(([, old]) => old === oldMap)?.[0]
  const units = (pixels: number) => pixels * 100
  const point = ({ x, y }: Point) => ({ x: units(x), y: units(y) })
  const rect = (old: Rect) => ({
    ...point(old),
    width: units(old.width),
    height: units(old.height),
  })

  /** Every tile the walls cover. They must all lie on whole tiles. */
  const tilesOf = (walls: readonly Rect[]) => {
    const tiles = new Set<string>()
    for (const wall of walls) {
      const [left, top, width, height] = [
        wall.x,
        wall.y,
        wall.width,
        wall.height,
      ].map((value) => value / 3200)
      expect([left, top, width, height].every(Number.isInteger)).toBe(true)
      for (let x = left; x < left + width; x += 1) {
        for (let y = top; y < top + height; y += 1) tiles.add(`${x},${y}`)
      }
    }
    return [...tiles].sort()
  }

  it.each(Object.entries(OLD_MAPS))("matches in %s", (key, oldKey) => {
    const room = innWorld.maps[key]
    const old = guestRoomMaps[oldKey]
    const oldDoors = extractTeleportZones(old)

    expect([room.width, room.height]).toEqual([
      units(old.width * old.tilewidth),
      units(old.height * old.tileheight),
    ])
    expect(tilesOf([...room.walls, ...room.furniture])).toEqual(
      tilesOf(extractCollisionWalls(old).map(rect)),
    )
    expect(
      room.doors.map(({ to, ...zone }) => ({
        ...zone,
        map: to.map,
        arrival: innWorld.maps[to.map].markers[to.marker],
        needsPress: true,
      })),
    ).toEqual(
      oldDoors.map((door, index) => ({
        ...rect(door),
        // There was no manager's room: its door led to room 1 too.
        ...(key === "hallway" && index === 2
          ? managersRoom
          : {
              map: newMapOf(door.targetMapKey),
              arrival: point(
                findSpawnPoint(
                  guestRoomMaps[door.targetMapKey],
                  door.spawnId!,
                )!,
              ),
            }),
        needsPress: door.interactionRequired,
      })),
    )
    expect(
      room.fixtures.map(({ type, x, y, width, height, ...fixture }) => ({
        ...{ type, x, y, width, height },
        ms: fixture.workSteps * 50,
        startsDone: fixture.startsDone,
      })),
    ).toEqual(
      extractFixturePlacements(old).map((fixture) => ({
        type: fixture.type,
        ...rect(fixture),
        ms: fixture.durationMs,
        startsDone: fixture.initiallyClean === true,
      })),
    )
  })

  it("has nothing but furniture and fixtures standing on its floors", () => {
    for (const { walls, furniture, fixtures, floors, markers } of Object.values(
      innWorld.maps,
    )) {
      const floor = new Set(tilesOf(floors))
      const isFloor = (tile: string) => floor.has(tile)
      expect(tilesOf(walls).filter(isFloor)).toEqual([])
      expect(tilesOf([...furniture, ...fixtures]).every(isFloor)).toBe(true)
      expect(tilesOf(floors)).toHaveLength(
        floors.reduce(
          (sum, each) => sum + (each.width * each.height) / 3200 ** 2,
          0,
        ),
      )
      for (const { x, y } of Object.values(markers)) {
        const tile = [x, y].map((each) => Math.floor(each / 3200))
        expect(isFloor(tile.join())).toBe(true)
      }
    }
  })

  it("matches in where guests wait", () => {
    const { mapKey, x, y } = createRoomState().openingGuest.npc
    expect(innWorld.desk).toEqual({ map: mapKey, ...point({ x, y }) })
  })

  it("matches in guest rooms and key slots", () => {
    const oldRooms = resolveGuestRooms(guestRoomMaps, guestRoomDefinitions)
    expect(innWorld.guestRooms).toEqual(
      Object.fromEntries(
        oldRooms.map(({ id, navigation }, index) => {
          const { roomId, label, ...slot } = KEY_RACK.slots[index]
          expect(roomId).toBe(id)
          return [
            id,
            {
              hallwayEntrance: {
                map: "hallway",
                ...point(navigation.hallwayEntrance),
              },
              interiorEntrance: {
                map: id,
                ...point(navigation.interiorEntrance),
              },
              guestDestination: {
                map: id,
                ...point(navigation.guestDestination),
              },
              keySlot: { map: KEY_RACK.mapKey, label, ...rect(slot) },
            },
          ]
        }),
      ),
    )
  })
})
