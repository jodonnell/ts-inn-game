import { describe, expect, it } from "vitest"
import { hasComponent } from "bitecs"
import { createGameWorld } from "@/src/old/ecs/world"
import { spawnPlayer } from "@/src/old/ecs/entities/player"
import { Position } from "@/src/old/ecs/components"

describe("ecs world", () => {
  it("spawns a player entity with position", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 12, y: 34 })

    expect(hasComponent(world, player, Position)).toBe(true)
    expect(Position.x[player]).toBe(12)
    expect(Position.y[player]).toBe(34)
  })
})
