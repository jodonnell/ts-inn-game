import roomMapJson from "@/assets/tiled/room.tmj?raw"
import { createFixtureCleaningSystem } from "@/src/old/ecs/systems/fixtureCleaning"
import room1Map from "@/assets/maps/room1.json"
import { extractTeleportZones, findSpawnPoint } from "@/src/old/maps/tiled"
import { describe, expect, it, vi } from "vitest"
import hallwayMapJson from "@/assets/tiled/hallway.tmj?raw"
import { Position, Velocity } from "@/src/old/ecs/components"
import { createGameWorld } from "@/src/old/ecs/world"
import { spawnPlayer } from "@/src/old/ecs/entities/player"
import { createMovementSystem } from "@/src/old/ecs/systems/movement"
import { createRoomLoader } from "@/src/old/game/roomLoader"
import { createRoomState } from "@/src/old/game/roomState"
import type { TiledMap } from "@/src/old/maps/tiled"

describe("real map collision", () => {
  it("blocks the player at the production hallway floor", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    const map = JSON.parse(hallwayMapJson) as TiledMap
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
    })

    expect(loadRoom("hallway")).toBe(true)
    expect(roomState.collisionWalls).toContainEqual({
      x: 32,
      y: 320,
      width: 768,
      height: 32,
    })

    Velocity.x[player] = 0
    Velocity.y[player] = 120
    const movementSystem = createMovementSystem(
      player,
      roomState.collisionWalls,
    )
    for (let frame = 0; frame < 60; frame += 1) {
      movementSystem(world, 1 / 60)
    }

    expect(Position.x[player]).toBe(128)
    expect(Position.y[player]).toBe(302)
  })
})

it("routes the second hallway door to room 2 and back to its own door", () => {
  const hallway = JSON.parse(hallwayMapJson) as TiledMap
  expect(
    extractTeleportZones(hallway).find((zone) => zone.x === 352)?.targetMapKey,
  ).toBe("room1")
  expect(extractTeleportZones(room1Map as TiledMap)[0].spawnId).toBe("b")
  expect(findSpawnPoint(hallway, "b")).toEqual({ x: 384, y: 256 })
})

it("opens with two made beds and a containable leak only in the furnished nicer room, persisting work through re-entry", () => {
  const world = createGameWorld()
  const player = spawnPlayer(world, { x: 0, y: 0 })
  const roomState = createRoomState()
  const load = createRoomLoader({
    mapsByKey: { room: JSON.parse(roomMapJson), room1: room1Map as TiledMap },
    player,
    roomState,
    mapContainer: { addChild: vi.fn(), removeChildren: vi.fn() },
    tileSpriteFactories: {
      room: () => ({ x: 0, y: 0 }),
      room1: () => ({ x: 0, y: 0 }),
    },
  })
  load("room")
  expect(roomState.fixtures).toHaveLength(1)
  expect(roomState.fixtures[0]).toMatchObject({ type: "bed", state: "clean" })
  load("room1")
  expect(roomState.fixtures.find((f) => f.type === "bed")?.state).toBe("clean")
  const leak = roomState.fixtures.find((f) => f.type === "leak")
  expect(leak).toMatchObject({ id: "leak-1", state: "dirty", durationMs: 8000 })
  expect(findSpawnPoint(room1Map as TiledMap, "a")).toEqual({ x: 288, y: 256 })
  expect(
    extractTeleportZones(room1Map as TiledMap)[0].interactionRequired,
  ).toBe(true)
  const decor = room1Map.layers.find((l) => l.name === "decor")
  expect(decor?.type === "tilelayer" && decor.data.includes(341)).toBe(true)
  roomState.setActiveFixtureId("leak-1")
  createFixtureCleaningSystem(
    player,
    { isHeld: () => true },
    roomState,
  )(world, 8)
  load("room")
  load("room1")
  expect(roomState.fixtures.find((f) => f.id === "leak-1")).toBe(leak)
  expect(leak?.state).toBe("contained")
  // The room key remains available regardless of the leak's condition.
  expect(roomState.toggleRoomKey("room-2")).toBe(true)
})
