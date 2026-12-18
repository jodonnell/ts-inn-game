import { describe, expect, it } from "vitest"
import { createGameWorld } from "@/src/old/ecs/world"
import { spawnPlayer } from "@/src/old/ecs/entities/player"
import { createRoomState } from "@/src/old/game/roomState"
import { createFixtureCleaningSystem } from "@/src/old/ecs/systems/fixtureCleaning"

describe("fixture cleaning system", () => {
  it("starts cleaning and advances progress while interaction is held", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    roomState.replaceFixtures([
      {
        id: "bed-1",
        type: "bed",
        x: 100,
        y: 100,
        width: 32,
        height: 32,
        durationMs: 4000,
        state: "dirty",
        progressMs: 0,
      },
    ])
    roomState.setActiveFixtureId("bed-1")
    const input = { isHeld: () => true }

    const system = createFixtureCleaningSystem(player, input, roomState)
    system(world, 0.5)

    expect(roomState.fixtures[0]).toEqual(
      expect.objectContaining({
        state: "cleaning",
        progressMs: 500,
      }),
    )
  })

  it("completes cleaning when progress reaches duration", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    roomState.replaceFixtures([
      {
        id: "bed-1",
        type: "bed",
        x: 100,
        y: 100,
        width: 32,
        height: 32,
        durationMs: 4000,
        state: "dirty",
        progressMs: 0,
      },
    ])
    roomState.setActiveFixtureId("bed-1")
    const input = { isHeld: () => true }

    const system = createFixtureCleaningSystem(player, input, roomState)
    system(world, 4)

    expect(roomState.fixtures[0]).toEqual(
      expect.objectContaining({
        state: "clean",
        progressMs: 4000,
      }),
    )
  })

  it("decays cleaning progress when interaction is released", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    roomState.replaceFixtures([
      {
        id: "bed-1",
        type: "bed",
        x: 100,
        y: 100,
        width: 32,
        height: 32,
        durationMs: 4000,
        state: "cleaning",
        progressMs: 1500,
      },
    ])
    roomState.setActiveFixtureId("bed-1")
    const input = { isHeld: () => false }

    const system = createFixtureCleaningSystem(player, input, roomState)
    system(world, 0.25)

    expect(roomState.fixtures[0]).toEqual(
      expect.objectContaining({
        state: "cleaning",
        progressMs: 1250,
      }),
    )
  })

  it("resets cleaning when no fixture is active", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const roomState = createRoomState()
    roomState.replaceFixtures([
      {
        id: "bed-1",
        type: "bed",
        x: 100,
        y: 100,
        width: 32,
        height: 32,
        durationMs: 4000,
        state: "cleaning",
        progressMs: 1500,
      },
    ])
    const input = { isHeld: () => true }

    const system = createFixtureCleaningSystem(player, input, roomState)
    system(world, 0.25)

    expect(roomState.fixtures[0]).toEqual(
      expect.objectContaining({
        state: "dirty",
        progressMs: 0,
      }),
    )
  })
})

it("contains a leak after eight seconds of manual work without permanently repairing it", () => {
  const world = createGameWorld()
  const room = createRoomState()
  room.replaceFixtures([
    {
      id: "leak-1",
      type: "leak",
      x: 0,
      y: 0,
      width: 64,
      height: 32,
      durationMs: 8000,
      state: "dirty",
      progressMs: 0,
    },
  ])
  room.setActiveFixtureId("leak-1")
  let held = true
  const step = createFixtureCleaningSystem(0, { isHeld: () => held }, room)
  step(world, 4)
  expect(room.fixtures[0]).toMatchObject({
    state: "cleaning",
    progressMs: 4000,
  })
  held = false
  step(world, 1)
  expect(room.fixtures[0].progressMs).toBeLessThan(4000)
  held = true
  step(world, 8)
  expect(room.fixtures[0]).toMatchObject({
    type: "leak",
    state: "contained",
    progressMs: 8000,
  })
  step(world, 1)
  expect(room.fixtures[0].state).toBe("contained")
})
