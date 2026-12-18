import hallwayJson from "@/assets/tiled/hallway.tmj?raw"
import roomJson from "@/assets/tiled/room.tmj?raw"
import { findSpawnPoint, extractTeleportZones } from "@/src/old/maps/tiled"
import { createFixtureCleaningSystem } from "@/src/old/ecs/systems/fixtureCleaning"
import room1Map from "@/assets/maps/room1.json"
import { extractFixturePlacements, type TiledMap } from "@/src/old/maps/tiled"
import type { RoomFixture } from "@/src/old/game/roomState"
import { expect, it, vi } from "vitest"
import { createRoomState } from "@/src/old/game/roomState"
import { createGameWorld } from "@/src/old/ecs/world"
import { createOpeningGuestSystem } from "@/src/old/game/openingGuest"

it("keeps one waiting guest and rings once across time, map changes, and system recreation", () => {
  const world = createGameWorld()
  const room = createRoomState()
  const bell = { play: vi.fn() }
  const wall = { x: 0, y: 0, width: 32, height: 32 }
  room.activeMapKey = "hallway"
  room.replaceCollisionWalls([wall])
  const step = createOpeningGuestSystem(room, bell)
  step(world, 0)
  const guest = room.openingGuest
  expect(guest).toMatchObject({
    status: "waiting",
    npc: { id: "guest", mapKey: "hallway", x: 544, y: 256 },
  })
  expect(room.npcs).toEqual([guest.npc])
  expect(bell.play).toHaveBeenCalledTimes(1)
  step(world, 86400)
  expect(room.collisionWalls).toHaveLength(2)
  room.activeMapKey = "room"
  room.replaceCollisionWalls([wall])
  step(world, 60)
  expect(room.npcs).toEqual([])
  expect(room.collisionWalls).toEqual([wall])
  room.activeMapKey = "hallway"
  createOpeningGuestSystem(room, bell)(world, 60)
  expect(room.npcs).toEqual([guest.npc])
  expect(guest.status).toBe("waiting")
  expect(bell.play).toHaveBeenCalledTimes(1)
  expect(createRoomState().openingGuest).not.toBe(guest)
  expect(createRoomState().openingGuest.bellRang).toBe(false)
})

it.each([
  ["room-1", "room", 128, 288, 352],
  ["room-2", "room1", 384, 288, 352],
] as const)(
  "walks to %s and stays across map changes",
  (id, mapKey, doorX, stayX, stayY) => {
    const world = createGameWorld()
    const room = createRoomState()
    const fixtures = extractFixturePlacements(room1Map as TiledMap).map(
      (fixture): RoomFixture => ({ ...fixture, state: "dirty", progressMs: 0 }),
    )
    fixtures.find((fixture) => fixture.type === "leak")!.state = "contained"
    room.fixturesByMap.set("room1", fixtures)
    room.toggleRoomKey(id)
    room.handKeyToGuest()
    const guest = room.openingGuest
    const step = createOpeningGuestSystem(room, { play: vi.fn() })
    room.activeMapKey = "hallway"
    room.activeNpcId = "guest"
    step(world, 1)
    expect(guest.npc.x).toBe(544)
    room.activeNpcId = null
    step(world, 0.5)
    expect(guest.npc.x).toBeLessThan(544)
    expect(guest.npc.x).toBeGreaterThan(doorX)
    for (let i = 0; i < 300; i++) step(world, 0.05)
    expect(guest).toMatchObject({
      status: "staying",
      assignedRoomId: id,
      npc: { mapKey, x: stayX, y: stayY },
    })
    expect(room.npcs).toEqual([])
    room.activeMapKey = mapKey
    createOpeningGuestSystem(room, { play: vi.fn() })(world, 100)
    expect(room.npcs).toEqual([guest.npc])
    expect(room.payments).toHaveLength(1)
  },
)

it.each(["unvisited", "dirty", "cleaning"])(
  "returns to complain about an %s leak after a delay, preserving progress offscreen",
  (condition) => {
    const world = createGameWorld()
    const room = createRoomState()
    if (condition !== "unvisited") {
      const fixtures = extractFixturePlacements(room1Map as TiledMap).map(
        (fixture): RoomFixture => ({
          ...fixture,
          state: "dirty",
          progressMs: 0,
        }),
      )
      fixtures.find((fixture) => fixture.type === "leak")!.state = condition as
        "dirty" | "cleaning"
      room.fixturesByMap.set("room1", fixtures)
    }
    room.toggleRoomKey("room-2")
    room.handKeyToGuest()
    const guest = room.openingGuest
    const step = createOpeningGuestSystem(room, { play: vi.fn() })
    step(world, 3)
    step(world, 2)
    expect(guest.status).toBe("staying")
    step(world, 1)
    expect(guest.status).toBe("staying")
    room.activeMapKey = "room"
    createOpeningGuestSystem(room, { play: vi.fn() })(world, 2)
    expect(guest.status).toBe("returning")
    expect(room.handKeyToGuest()).toBe(false)
    step(world, 0.5)
    expect(guest.npc.y).toBeLessThan(352)
    expect(guest.npc.y).toBeGreaterThan(256)
    step(world, 2)
    expect(guest.npc).toMatchObject({ mapKey: "hallway", x: 384, y: 256 })
    step(world, 0.5)
    expect(guest.npc.x).toBeGreaterThan(384)
    step(world, 2)
    expect(guest).toMatchObject({
      status: "complaining",
      npc: { x: 544, y: 256, dialogKey: "guestComplaint" },
    })
    step(world, 86400)
    expect(guest.status).toBe("complaining")
    expect(room.rooms[1]).toMatchObject({
      occupiedGuestId: "guest",
      keyHolder: "guest",
    })
  },
)

it("exchanges keys on complaint recovery, releases the old room, and stays without a second payment", () => {
  const room = createRoomState()
  const world = createGameWorld()
  const step = createOpeningGuestSystem(room, { play: vi.fn() })
  room.toggleRoomKey("room-2")
  room.handKeyToGuest()
  for (let i = 0; i < 200; i++) step(world, 0.1)
  expect(room.openingGuest.status).toBe("complaining")
  expect(room.handKeyToGuest()).toBe(false)
  room.toggleRoomKey("room-1")
  room.rooms[0].occupiedGuestId = "another-guest"
  expect(room.handKeyToGuest()).toBe(false)
  expect(room.rooms[1].occupiedGuestId).toBe("guest")
  room.rooms[0].occupiedGuestId = null
  expect(room.handKeyToGuest()).toBe(true)
  expect(room.openingGuest).toMatchObject({
    status: "walking",
    assignedRoomId: "room-1",
    npc: { dialogKey: "guestReassigned" },
  })
  expect(room.rooms).toMatchObject([
    { id: "room-1", occupiedGuestId: "guest", keyHolder: "guest" },
    { id: "room-2", occupiedGuestId: null, keyHolder: "rack" },
  ])
  expect(room.payments).toEqual([
    { guestId: "guest", roomId: "room-2", amount: 50 },
  ])
  room.activeNpcId = "guest"
  step(world, 10)
  expect(room.openingGuest.npc.x).toBe(544)
  room.activeNpcId = null
  for (let i = 0; i < 200; i++) step(world, 0.1)
  room.activeMapKey = "room"
  createOpeningGuestSystem(room, { play: vi.fn() })(world, 86400)
  expect(room.openingGuest).toMatchObject({
    status: "staying",
    assignedRoomId: "room-1",
    npc: { mapKey: "room", x: 288, y: 352 },
  })
  expect(room.npcs).toEqual([room.openingGuest.npc])
  expect(room.handKeyToGuest()).toBe(false)
  expect(room.payments).toHaveLength(1)
})

it.each(["room-1", "room-2"])(
  "leaves persistent, cleanable spots along the hallway route to %s",
  (roomId) => {
    const world = createGameWorld()
    const room = createRoomState()
    room.activeMapKey = "hallway"
    room.fixturesByMap.set("hallway", [])
    const step = createOpeningGuestSystem(room, { play: vi.fn() })
    step(world, 10)
    expect(room.fixtures).toEqual([])
    room.toggleRoomKey(roomId)
    room.handKeyToGuest()
    room.activeNpcId = "guest"
    step(world, 10)
    expect(room.fixtures).toEqual([])
    room.activeNpcId = null
    step(world, 0.5)
    expect(room.fixtures).toHaveLength(1)
    expect(room.fixtures[0]).toMatchObject({
      type: "mud",
      state: "dirty",
      durationMs: 2000,
    })
    step(world, 10)
    expect(room.fixtures).toHaveLength(roomId === "room-1" ? 10 : 4)
    expect(new Set(room.fixtures.map((spot) => spot.x)).size).toBe(
      roomId === "room-1" ? 10 : 4,
    )
    expect(room.fixturesByMap.get("hallway")).toEqual(room.fixtures)
    room.activeFixtureId = room.fixtures[0].id
    createFixtureCleaningSystem(0, { isHeld: () => true }, room)(world, 2)
    expect(room.fixtures[0].state).toBe("clean")
    room.activeMapKey = "room"
    room.replaceFixtures([])
    const recreated = createOpeningGuestSystem(room, { play: vi.fn() })
    for (let i = 0; i < 100; i++) recreated(world, 1)
    expect(room.fixtures).toEqual([])
    expect(room.fixturesByMap.get("hallway")).toHaveLength(
      roomId === "room-1" ? 10 : 8,
    )
    expect(room.fixturesByMap.get("hallway")![0].state).toBe("clean")
  },
)

it("spaces mud along actual movement across ticks and system recreation", () => {
  const world = createGameWorld()
  const room = createRoomState()
  room.activeMapKey = "hallway"
  room.toggleRoomKey("room-1")
  room.handKeyToGuest()
  room.openingGuest.npc.x = 224
  room.openingGuest.npc.y = 328
  const step = createOpeningGuestSystem(room, { play: vi.fn() })
  step(world, 0.25)
  expect(room.fixtures).toEqual([])
  createOpeningGuestSystem(room, { play: vi.fn() })(world, 0.25)
  expect(room.fixtures).toHaveLength(1)
  expect(room.fixtures[0]).toMatchObject({ x: 180, y: 296 })
  step(world, 10)
  expect(room.fixtures.map(({ x, y }) => ({ x, y }))).toEqual([
    { x: 180, y: 296 },
    { x: 148, y: 272 },
    { x: 116, y: 248 },
  ])
})

it("leaves a visible trail at the game's 60 Hz simulation rate", () => {
  const world = createGameWorld()
  const room = createRoomState()
  room.activeMapKey = "hallway"
  room.toggleRoomKey("room-1")
  room.handKeyToGuest()
  const step = createOpeningGuestSystem(room, { play: vi.fn() })
  for (let frame = 0; frame < 300; frame++) step(world, 1 / 60)
  expect(room.fixtures).toHaveLength(10)
  expect(room.fixtures[0].x).toBeCloseTo(492)
  expect(room.fixtures[9].x).toBeCloseTo(132)
})

it.each(["room-1", "room-2", "room-3"])(
  "uses configured entrances and guest destinations for %s in both directions",
  (id) => {
    const room = createRoomState()
    const world = createGameWorld()
    const configuredRoom = {
      id,
      mapKey: `interior-${id}`,
      occupiedGuestId: null,
      keyHolder: "rack" as const,
      navigation: {
        hallwayEntrance: { x: 464, y: 296 },
        interiorEntrance: { x: 160, y: 192 },
        guestDestination: { x: 224, y: 320 },
      },
    }
    const index = room.rooms.findIndex((candidate) => candidate.id === id)
    if (index < 0) room.rooms.push(configuredRoom)
    else room.rooms[index] = configuredRoom
    room.toggleRoomKey(id)
    expect(room.handKeyToGuest()).toBe(true)
    const guest = room.openingGuest
    const step = createOpeningGuestSystem(room, { play: vi.fn() })
    guest.npc.x = 464
    guest.npc.y = 296
    step(world, 0)
    expect(guest.npc).toMatchObject({
      mapKey: configuredRoom.mapKey,
      x: 160,
      y: 192,
    })
    step(world, 10)
    expect(guest).toMatchObject({
      status: "staying",
      npc: { x: 224, y: 320 },
    })
    guest.status = "returning"
    step(world, 0.5)
    expect(guest.npc.x).toBeLessThan(224)
    expect(guest.npc.y).toBeLessThan(320)
    step(world, 10)
    expect(guest.npc).toMatchObject({ mapKey: "hallway", x: 464, y: 296 })
    step(world, 10)
    expect(guest).toMatchObject({
      status: "complaining",
      npc: { mapKey: "hallway", x: 544, y: 256 },
    })
  },
)

const navigationMaps = (): Record<string, TiledMap> => {
  const maps = {
    hallway: JSON.parse(hallwayJson) as TiledMap,
    room: JSON.parse(roomJson) as TiledMap,
    room1: structuredClone(room1Map) as TiledMap,
  }
  for (const map of [maps.room, maps.room1]) {
    for (const layer of map.layers) {
      if (layer.type === "objectgroup")
        layer.objects = layer.objects.filter(
          (object) => object.name !== "guest_destination",
        )
    }
    map.layers.push({
      type: "objectgroup",
      name: "guest markers",
      objects: [
        {
          id: 999,
          name: "guest_destination",
          x: 224,
          y: 304,
          width: 0,
          height: 16,
        },
      ],
    })
  }
  return maps
}

it.each(["room-1", "room-2"])(
  "resolves moved authored markers for %s and shares player door destinations",
  (id) => {
    const maps = navigationMaps()
    for (const map of Object.values(maps)) {
      for (const layer of map.layers) {
        if (layer.type !== "objectgroup" || layer.name !== "spawns") continue
        layer.offsetx = 16
        layer.offsety = 8
      }
    }
    const room = createRoomState(maps)
    const assigned = room.rooms.find((candidate) => candidate.id === id)!
    const entry = extractTeleportZones(maps.hallway).find(
      (zone) => zone.targetMapKey === assigned.mapKey,
    )!
    const exit = extractTeleportZones(maps[assigned.mapKey]).find(
      (zone) => zone.targetMapKey === "hallway",
    )!
    const interior = findSpawnPoint(maps[assigned.mapKey], entry.spawnId!)
    const hallway = findSpawnPoint(maps.hallway, exit.spawnId!)
    expect(interior).not.toBeNull()
    expect(assigned.navigation.interiorEntrance).toEqual(interior)
    expect(assigned.navigation.hallwayEntrance).toEqual(hallway)
    room.toggleRoomKey(id)
    room.handKeyToGuest()
    const world = createGameWorld()
    const step = createOpeningGuestSystem(room, { play: vi.fn() })
    step(world, 20)
    expect(room.openingGuest.npc).toMatchObject({
      mapKey: assigned.mapKey,
      ...interior,
    })
    step(world, 20)
    expect(room.openingGuest.npc).toMatchObject({ x: 224, y: 320 })
    room.openingGuest.status = "returning"
    step(world, 20)
    expect(room.openingGuest.npc).toMatchObject({
      mapKey: "hallway",
      ...hallway,
    })
  },
)

it("validates missing room maps and navigation markers with room context", () => {
  const maps = navigationMaps()
  delete maps.room
  expect(() => createRoomState(maps)).toThrow(/room-1.*room/)
  const missingMarker = navigationMaps()
  missingMarker.room.layers = []
  expect(() => createRoomState(missingMarker)).toThrow(/room-1.*room.*a/)
})
