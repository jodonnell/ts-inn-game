import { describe, expect, it, vi } from "vitest"
import { getNpcCollisionWall } from "@/src/old/game/npcs"
import { createRoomLoader } from "@/src/old/game/roomLoader"
import { createGameWorld } from "@/src/old/ecs/world"
import { spawnPlayer } from "@/src/old/ecs/entities/player"
import { Position } from "@/src/old/ecs/components"
import type { TiledMap } from "@/src/old/maps/tiled"
import { createRoomState } from "@/src/old/game/roomState"
import { createFixtureCleaningSystem } from "@/src/old/ecs/systems/fixtureCleaning"

describe("room loader", () => {
  it("projects persistent NPC locations on transitions, unload, and revisits without a behavior tick", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const guest = { ...roomState.openingGuest.npc }
    const manager = { ...guest, id: "manager", mapKey: "room", x: 100 }
    roomState.updateNpc(guest)
    roomState.updateNpc(manager)
    const map: TiledMap = {
      width: 20,
      height: 12,
      tilewidth: 32,
      tileheight: 32,
      layers: [],
      tilesets: [],
    }
    const wall = { x: 0, y: 0, width: 32, height: 32 }
    const load = createRoomLoader({
      mapsByKey: { hallway: map, room: map },
      player,
      roomState,
      mapContainer: { addChild: vi.fn(), removeChildren: vi.fn() },
      tileSpriteFactories: {
        hallway: () => ({ x: 0, y: 0 }),
        room: () => ({ x: 0, y: 0 }),
      },
      fallbackCollisionWalls: [wall],
    })

    load("hallway")
    expect(roomState.npcs).toEqual([guest])
    expect(roomState.collisionWalls).toEqual([wall, getNpcCollisionWall(guest)])
    roomState.setActiveNpcId(guest.id)

    load("room")
    expect(roomState.npcs).toEqual([manager])
    expect(roomState.activeNpcId).toBeNull()
    expect(roomState.collisionWalls).toEqual([
      wall,
      getNpcCollisionWall(manager),
    ])
    roomState.setActiveNpcId(manager.id)
    load.unloadRoom()
    expect(roomState.npcs).toEqual([])
    expect(roomState.activeNpcId).toBeNull()
    expect(roomState.collisionWalls).toEqual([wall])

    roomState.updateNpc({ ...guest, mapKey: "room", x: 200 })
    load("hallway")
    expect(roomState.npcs).toEqual([])
    expect(roomState.collisionWalls).toEqual([wall])
    load("room")
    expect(roomState.npcs).toEqual([
      { ...guest, mapKey: "room", x: 200 },
      manager,
    ])
    expect(roomState.collisionWalls).toEqual([
      wall,
      getNpcCollisionWall({ ...guest, x: 200 }),
      getNpcCollisionWall(manager),
    ])
  })

  it("preserves a cleaned bed across maps and loader recreation without sharing room or game state", () => {
    const map: TiledMap = {
      width: 20,
      height: 12,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "objectgroup",
          name: "fixtures",
          objects: [
            {
              id: 1,
              x: 100,
              y: 100,
              width: 64,
              height: 32,
              properties: [
                { name: "fixtureType", type: "string", value: "bed" },
                { name: "fixtureId", type: "string", value: "bed-1" },
                { name: "durationMs", type: "int", value: 4000 },
              ],
            },
          ],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const makeLoader = (state = roomState) =>
      createRoomLoader({
        mapsByKey: { room1: map, room2: map },
        player,
        roomState: state,
        mapContainer: { addChild: vi.fn(), removeChildren: vi.fn() },
        tileSpriteFactories: {
          room1: () => ({ x: 0, y: 0 }),
          room2: () => ({ x: 0, y: 0 }),
        },
      })
    const load = makeLoader()
    load("room1")
    roomState.setActiveFixtureId("bed-1")
    createFixtureCleaningSystem(
      player,
      { isHeld: () => true },
      roomState,
    )(world, 4)
    expect(roomState.fixtures[0].state).toBe("clean")

    load("room2")
    expect(roomState.fixtures[0].state).toBe("dirty")
    expect(roomState.activeFixtureId).toBeNull()
    load("room1")
    expect(roomState.fixtures[0]).toMatchObject({
      state: "clean",
      progressMs: 4000,
    })

    load.unloadRoom()
    expect(roomState.fixtures).toEqual([])
    makeLoader()("room1")
    expect(roomState.fixtures[0].state).toBe("clean")

    const freshState = createRoomState()
    makeLoader(freshState)("room1")
    expect(freshState.fixtures[0].state).toBe("dirty")
  })

  it("preserves room occupancy and carried keys through unload and loader recreation", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const map: TiledMap = {
      width: 20,
      height: 12,
      tilewidth: 32,
      tileheight: 32,
      layers: [],
      tilesets: [],
    }
    const makeLoader = () =>
      createRoomLoader({
        mapsByKey: { hallway: map, room: map },
        player,
        roomState,
        mapContainer: { addChild: vi.fn(), removeChildren: vi.fn() },
        tileSpriteFactories: {
          hallway: () => ({ x: 0, y: 0 }),
          room: () => ({ x: 0, y: 0 }),
        },
      })
    const load = makeLoader()
    load("hallway")
    expect(roomState.activeMapKey).toBe("hallway")
    roomState.toggleRoomKey("room-1")
    roomState.rooms[1].occupiedGuestId = "guest-2"
    load("room")
    expect(roomState.activeMapKey).toBe("room")
    load.unloadRoom()
    expect(roomState.activeMapKey).toBeNull()
    makeLoader()("hallway")
    expect(roomState.rooms[0].keyHolder).toBe("player")
    expect(roomState.rooms[1].occupiedGuestId).toBe("guest-2")
    expect(createRoomState().rooms[1].occupiedGuestId).toBeNull()
  })

  it("loads map data into room state and moves the player", () => {
    const map: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "tilelayer",
          name: "ground",
          width: 1,
          height: 1,
          data: [1],
        },
        {
          type: "objectgroup",
          name: "objects",
          objects: [
            {
              id: 1,
              name: "player_spawn",
              x: 100,
              y: 120,
              width: 0,
              height: 0,
            },
            {
              id: 2,
              x: 10,
              y: 20,
              width: 16,
              height: 16,
              properties: [{ name: "teleport", type: "string", value: "inn" }],
            },
            {
              id: 3,
              x: 200,
              y: 220,
              width: 20,
              height: 10,
              properties: [
                { name: "interaction", type: "string", value: "bell" },
              ],
            },
            {
              id: 4,
              x: 40,
              y: 50,
              width: 30,
              height: 10,
              properties: [{ name: "collision", type: "bool", value: true }],
            },
            {
              id: 5,
              x: 260,
              y: 96,
              width: 64,
              height: 32,
              properties: [
                { name: "fixtureType", type: "string", value: "bed" },
                { name: "fixtureId", type: "string", value: "bed-1" },
                { name: "durationMs", type: "int", value: 4000 },
              ],
            },
          ],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi.fn(() => ({ x: 0, y: 0 }))
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: map },
      player,
      mapContainer,
      tileSpriteFactories: { room1: tileSpriteFactory },
      roomState,
    })

    const loaded = loadRoom("room1")

    expect(loaded).toBe(true)
    expect(Position.x[player]).toBe(100)
    expect(Position.y[player]).toBe(120)
    expect(roomState.collisionWalls).toEqual([
      { x: 40, y: 50, width: 30, height: 10 },
      { x: 260, y: 96, width: 64, height: 32 },
    ])
    expect(roomState.teleportState.zones).toEqual([
      { x: 10, y: 20, width: 16, height: 16, targetMapKey: "inn" },
    ])
    expect(roomState.fixtures).toEqual([
      {
        id: "bed-1",
        type: "bed",
        x: 260,
        y: 96,
        width: 64,
        height: 32,
        durationMs: 4000,
        state: "dirty",
        progressMs: 0,
      },
    ])
    expect(roomState.interactionPoint).toEqual({
      x: 210,
      y: 225,
      radius: 10,
      offsetY: 16,
      bounds: {
        x: 200,
        y: 220,
        width: 20,
        height: 10,
      },
    })
    expect(mapContainer.removeChildren).toHaveBeenCalledTimes(1)
    expect(mapContainer.addChild).toHaveBeenCalledTimes(1)
  })

  it("does not add scheduled npcs or their collision walls while loading a room", () => {
    const map: TiledMap = {
      width: 20,
      height: 12,
      tilewidth: 32,
      tileheight: 32,
      layers: [],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi.fn(() => ({ x: 0, y: 0 }))
    const loadRoom = createRoomLoader({
      mapsByKey: { hallway: map },
      player,
      mapContainer,
      tileSpriteFactories: { hallway: tileSpriteFactory },
      roomState,
      fallbackCollisionWalls: [],
    })

    expect(loadRoom("hallway")).toBe(true)

    expect(roomState.npcs).toEqual([])
    expect(roomState.collisionWalls).not.toContainEqual({
      x: 696,
      y: 248,
      width: 16,
      height: 8,
    })
  })

  it("adds fixture bounds to room collision walls", () => {
    const map: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "objectgroup",
          name: "fixtures",
          objects: [
            {
              id: 1,
              x: 416,
              y: 224,
              width: 64,
              height: 64,
              properties: [
                { name: "fixtureType", type: "string", value: "bed" },
                { name: "fixtureId", type: "string", value: "bed-1" },
                { name: "durationMs", type: "int", value: 4000 },
              ],
            },
          ],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: map },
      player,
      mapContainer: {
        addChild: vi.fn(),
        removeChildren: vi.fn(),
      },
      tileSpriteFactories: { room1: vi.fn(() => ({ x: 0, y: 0 })) },
      roomState,
      fallbackCollisionWalls: [],
    })

    loadRoom("room1")

    expect(roomState.collisionWalls).toContainEqual({
      x: 416,
      y: 224,
      width: 64,
      height: 64,
    })
  })

  it("updates camera bounds from the loaded map dimensions", () => {
    const map: TiledMap = {
      width: 10,
      height: 8,
      tilewidth: 32,
      tileheight: 16,
      layers: [],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi.fn(() => ({ x: 0, y: 0 }))
    const camera = {
      setBounds: vi.fn(),
    }
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: map },
      player,
      mapContainer,
      tileSpriteFactories: { room1: tileSpriteFactory },
      roomState,
      camera,
    })

    loadRoom("room1")

    expect(camera.setBounds).toHaveBeenCalledWith({
      x: 0,
      y: 0,
      width: 320,
      height: 128,
    })
  })

  it("uses the default spawn when the map has no player spawn", () => {
    const map: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "tilelayer",
          name: "ground",
          width: 1,
          height: 1,
          data: [0],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi.fn(() => ({ x: 0, y: 0 }))
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: map },
      player,
      mapContainer,
      tileSpriteFactories: { room1: tileSpriteFactory },
      roomState,
    })

    const loaded = loadRoom("room1")

    expect(loaded).toBe(true)
    expect(Position.x[player]).toBe(200)
    expect(Position.y[player]).toBe(200)
  })

  it("disables interaction when the map has no matching interaction object", () => {
    const map: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "tilelayer",
          name: "ground",
          width: 1,
          height: 1,
          data: [0],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi.fn(() => ({ x: 0, y: 0 }))
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: map },
      player,
      mapContainer,
      tileSpriteFactories: { room1: tileSpriteFactory },
      roomState,
    })

    expect(loadRoom("room1")).toBe(true)
    expect(roomState.interactionPoint).toEqual({
      enabled: false,
      x: 0,
      y: 0,
      radius: 0,
      offsetY: 0,
      bounds: {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      },
    })
  })

  it("uses a named spawn when provided", () => {
    const map: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "objectgroup",
          name: "objects",
          objects: [
            {
              id: 1,
              name: "player_spawn",
              x: 100,
              y: 120,
              width: 0,
              height: 0,
            },
            {
              id: 2,
              x: 300,
              y: 340,
              width: 0,
              height: 0,
              properties: [
                { name: "player_spawn", type: "string", value: "pointA" },
              ],
            },
          ],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi.fn(() => ({ x: 0, y: 0 }))
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: map },
      player,
      mapContainer,
      tileSpriteFactories: { room1: tileSpriteFactory },
      roomState,
    })

    const loaded = loadRoom("room1", "pointA")

    expect(loaded).toBe(true)
    expect(Position.x[player]).toBe(300)
    expect(Position.y[player]).toBe(340)
  })

  it("reports the active map key", () => {
    const map: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi.fn(() => ({ x: 0, y: 0 }))
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: map },
      player,
      mapContainer,
      tileSpriteFactories: { room1: tileSpriteFactory },
      roomState,
    })

    expect(loadRoom.getCurrentMapKey()).toBeNull()

    loadRoom("room1")

    expect(loadRoom.getCurrentMapKey()).toBe("room1")

    loadRoom.unloadRoom()

    expect(loadRoom.getCurrentMapKey()).toBeNull()
  })

  it("unloads room state and allows reloading the same map", () => {
    const map: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "objectgroup",
          name: "objects",
          objects: [
            {
              id: 1,
              name: "player_spawn",
              x: 100,
              y: 120,
              width: 0,
              height: 0,
            },
            {
              id: 2,
              x: 10,
              y: 20,
              width: 16,
              height: 16,
              properties: [{ name: "teleport", type: "string", value: "inn" }],
            },
            {
              id: 3,
              x: 200,
              y: 220,
              width: 20,
              height: 10,
              properties: [
                { name: "interaction", type: "string", value: "bell" },
              ],
            },
            {
              id: 4,
              x: 40,
              y: 50,
              width: 30,
              height: 10,
              properties: [{ name: "collision", type: "bool", value: true }],
            },
            {
              id: 5,
              x: 260,
              y: 96,
              width: 64,
              height: 32,
              properties: [
                { name: "fixtureType", type: "string", value: "bed" },
                { name: "fixtureId", type: "string", value: "bed-1" },
                { name: "durationMs", type: "int", value: 4000 },
              ],
            },
          ],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }

    const fallbackInteraction = {
      x: 8,
      y: 12,
      radius: 10,
      offsetY: 16,
      bounds: { x: 4, y: 6, width: 8, height: 8 },
    }
    const fallbackWalls = [{ x: 1, y: 2, width: 3, height: 4 }]

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi.fn(() => ({ x: 0, y: 0 }))
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: map },
      player,
      mapContainer,
      tileSpriteFactories: { room1: tileSpriteFactory },
      roomState,
      fallbackInteractionPoint: fallbackInteraction,
      fallbackCollisionWalls: fallbackWalls,
    })

    const loaded = loadRoom("room1")
    expect(loaded).toBe(true)

    loadRoom.unloadRoom()

    expect(roomState.collisionWalls).toEqual(fallbackWalls)
    expect(roomState.teleportState.zones).toEqual([])
    expect(roomState.interactionPoint).toEqual(fallbackInteraction)
    expect(mapContainer.removeChildren).toHaveBeenCalledTimes(2)

    const loadedAgain = loadRoom("room1")
    expect(loadedAgain).toBe(true)
  })

  it("unloads before loading a different map", () => {
    const mapOne: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "objectgroup",
          name: "objects",
          objects: [
            {
              id: 1,
              name: "player_spawn",
              x: 100,
              y: 120,
              width: 0,
              height: 0,
            },
            {
              id: 2,
              x: 40,
              y: 50,
              width: 30,
              height: 10,
              properties: [{ name: "collision", type: "bool", value: true }],
            },
          ],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }
    const mapTwo: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "objectgroup",
          name: "objects",
          objects: [
            {
              id: 1,
              name: "player_spawn",
              x: 10,
              y: 20,
              width: 0,
              height: 0,
            },
            {
              id: 2,
              x: 5,
              y: 6,
              width: 7,
              height: 8,
              properties: [{ name: "collision", type: "bool", value: true }],
            },
          ],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi.fn(() => ({ x: 0, y: 0 }))
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: mapOne, room2: mapTwo },
      player,
      mapContainer,
      tileSpriteFactories: {
        room1: tileSpriteFactory,
        room2: tileSpriteFactory,
      },
      roomState,
    })

    const unloadSpy = vi.spyOn(loadRoom, "unloadRoom")

    expect(loadRoom("room1")).toBe(true)
    expect(loadRoom("room2")).toBe(true)

    expect(roomState.collisionWalls).toEqual([
      { x: 5, y: 6, width: 7, height: 8 },
    ])
    expect(unloadSpy).toHaveBeenCalledTimes(1)
  })

  it("renders overhang layers into a foreground container", () => {
    const map: TiledMap = {
      width: 1,
      height: 1,
      tilewidth: 32,
      tileheight: 32,
      layers: [
        {
          type: "tilelayer",
          name: "ground",
          width: 1,
          height: 1,
          data: [1],
        },
        {
          type: "tilelayer",
          name: "overhang",
          width: 1,
          height: 1,
          data: [2],
        },
      ],
      tilesets: [{ firstgid: 1 }],
    }

    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const mapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const foregroundMapContainer = {
      addChild: vi.fn(),
      removeChildren: vi.fn(),
    }
    const tileSpriteFactory = vi
      .fn()
      .mockReturnValueOnce({ id: "ground" })
      .mockReturnValueOnce({ id: "overhang" })
    const loadRoom = createRoomLoader({
      mapsByKey: { room1: map },
      player,
      mapContainer,
      foregroundMapContainer,
      tileSpriteFactories: { room1: tileSpriteFactory },
      roomState,
    })

    expect(loadRoom("room1")).toBe(true)

    expect(mapContainer.addChild).toHaveBeenCalledWith(
      expect.objectContaining({ id: "ground" }),
    )
    expect(foregroundMapContainer.addChild).toHaveBeenCalledWith(
      expect.objectContaining({ id: "overhang" }),
    )
    expect(mapContainer.removeChildren).toHaveBeenCalledTimes(1)
    expect(foregroundMapContainer.removeChildren).toHaveBeenCalledTimes(1)
  })
})

it("reloads persistent mud without blocking walking over the trail", () => {
  const roomState = createRoomState()
  const spot = {
    id: "guest-mud-1",
    type: "mud",
    x: 492,
    y: 264,
    width: 24,
    height: 12,
    state: "dirty" as const,
    durationMs: 2000,
    progressMs: 0,
  }
  roomState.fixturesByMap.set("hallway", [spot])
  const map: TiledMap = {
    width: 20,
    height: 12,
    tilewidth: 32,
    tileheight: 32,
    layers: [],
    tilesets: [],
  }
  const world = createGameWorld()
  const player = spawnPlayer(world, { x: 0, y: 0 })
  const load = createRoomLoader({
    mapsByKey: { hallway: map },
    player,
    roomState,
    mapContainer: { addChild: vi.fn(), removeChildren: vi.fn() },
    tileSpriteFactories: { hallway: () => ({ x: 0, y: 0 }) },
    fallbackCollisionWalls: [],
  })
  load("hallway")
  expect(roomState.fixtures).toEqual([spot])
  expect(roomState.collisionWalls).toEqual([])
  roomState.activeFixtureId = spot.id
  createFixtureCleaningSystem(
    player,
    { isHeld: () => true },
    roomState,
  )(world, 2)
  load.unloadRoom()
  load("hallway")
  expect(roomState.fixtures[0].state).toBe("clean")
  expect(roomState.collisionWalls).toEqual([])
})
