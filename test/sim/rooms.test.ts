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
