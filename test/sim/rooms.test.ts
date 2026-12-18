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
import { innWorld } from "@/src/sim/rooms"
import type { Point, Rect } from "@/src/sim/world"

describe("the inn", () => {
  it("has a hallway with a door to each room and a third to room 1", () => {
    const { markers, doors } = innWorld.maps.hallway
    expect(markers).toEqual({
      "room-1-door": { x: 12800, y: 25600 },
      "room-2-door": { x: 38400, y: 25600 },
      desk: { x: 54400, y: 25600 },
    })
    expect(doors.map(({ x, to }) => [x, to])).toEqual([
      [9600, { map: "room-1", marker: "entrance" }],
      [35200, { map: "room-2", marker: "entrance" }],
      [60800, { map: "room-1", marker: "entrance" }],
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

describe("the inn's windows and lamps", () => {
  type OnWall = (typeof innWorld.maps)[string]["lamps"][number]
  const TILE = 3200
  /** What each covers along its wall, from where to where. */
  const spanOf = ({ x, y, facing }: Omit<OnWall, "kind">, width: number) => {
    const middle = facing === "south" ? x : y
    return [middle - width / 2, middle + width / 2] as const
  }
  const onWalls = ({ windows, lamps }: (typeof innWorld.maps)[string]) => [
    ...windows.map((each) => ({ each, span: spanOf(each, each.width) })),
    ...lamps.map((each) => ({ each, span: spanOf(each, 0.3 * TILE) })),
  ]
  const overlap = (one: readonly number[], other: readonly number[]) =>
    Math.min(one[1], other[1]) - Math.max(one[0], other[0])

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
            expect(overlap(span, [x, x + width])).toBeLessThanOrEqual(0)
          }
        }
        for (const other of all) {
          if (other.each === each || other.each.facing !== each.facing) continue
          const sameWall =
            each.facing === "south"
              ? other.each.y === each.y
              : other.each.x === each.x
          if (sameWall) expect(overlap(span, other.span)).toBeLessThan(0)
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

/*
 * The old game's rooms, read from its map files. This goes when it does (5.1).
 */
describe("the inn's layout compared with the old game's", () => {
  const OLD_MAPS = { hallway: "hallway", "room-1": "room", "room-2": "room1" }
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
      oldDoors.map((door) => ({
        ...rect(door),
        map: newMapOf(door.targetMapKey),
        arrival: point(
          findSpawnPoint(guestRoomMaps[door.targetMapKey], door.spawnId!)!,
        ),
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
        expect(isFloor(`${x / 3200},${y / 3200}`)).toBe(true)
      }
    }
  })

  it("matches in where players start", () => {
    expect(innWorld.playerStart).toEqual({
      map: "hallway",
      ...point(findSpawnPoint(guestRoomMaps.hallway, "player_spawn")!),
    })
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
