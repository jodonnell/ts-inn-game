import room1Map from "@/assets/maps/room1.json"
import { extractTeleportZones, findSpawnPoint } from "@/src/maps/tiled"
import { describe, expect, it, vi } from "vitest"
import hallwayMapJson from "@/assets/tiled/hallway.tmj?raw"
import { Position, Velocity } from "@/src/ecs/components"
import { createGameWorld } from "@/src/ecs/world"
import { spawnPlayer } from "@/src/ecs/entities/player"
import { createMovementSystem } from "@/src/ecs/systems/movement"
import { createRoomLoader } from "@/src/game/roomLoader"
import { createRoomState } from "@/src/game/roomState"
import type { TiledMap } from "@/src/maps/tiled"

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

    expect(Position.x[player]).toBe(96)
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
