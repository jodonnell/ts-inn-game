import { describe, expect, it, vi } from "vitest"
import { Position } from "@/src/ecs/components"
import { createGameWorld } from "@/src/ecs/world"
import { spawnPlayer } from "@/src/ecs/entities/player"
import { createInteractionSystem } from "@/src/ecs/systems/interaction"
import { createRoomState } from "@/src/game/roomState"

describe("interaction system", () => {
  it("takes and returns the nearest rack key only on interaction in the rack map", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 552, y: 208 })
    const state = createRoomState()
    const input = { consume: vi.fn(() => true) }
    const sound = { play: vi.fn() }
    const system = createInteractionSystem(player, input, state, sound)
    state.activeMapKey = "room"
    system(world, 0)
    expect(state.rooms[0].keyHolder).toBe("rack")
    expect(input.consume).not.toHaveBeenCalled()
    state.activeMapKey = "hallway"
    input.consume.mockReturnValue(false)
    system(world, 0)
    expect(state.rooms[0].keyHolder).toBe("rack")
    input.consume.mockReturnValue(true)
    system(world, 0)
    expect(state.rooms.map((room) => room.keyHolder)).toEqual([
      "player",
      "rack",
    ])
    system(world, 0)
    expect(state.rooms[0].keyHolder).toBe("rack")
    Position.x[player] = 592
    system(world, 0)
    expect(state.rooms.map((room) => room.keyHolder)).toEqual([
      "rack",
      "player",
    ])
    Position.y[player] = 300
    system(world, 0)
    expect(state.rooms[1].keyHolder).toBe("player")
    expect(sound.play).not.toHaveBeenCalled()
  })

  it("still talks to the manager beneath the wall-mounted rack", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 544, y: 240 })
    const state = createRoomState()
    state.activeMapKey = "hallway"
    state.replaceNpcs([
      {
        id: "manager",
        name: "Manager",
        mapKey: "hallway",
        x: 544,
        y: 256,
        width: 32,
        height: 32,
      },
    ])
    const conversation = { startConversation: vi.fn() }
    createInteractionSystem(
      player,
      { consume: () => true },
      state,
      { play: vi.fn() },
      conversation,
    )(world, 0)
    expect(conversation.startConversation).toHaveBeenCalledWith(state.npcs[0])
    expect(state.rooms[0].keyHolder).toBe("rack")
  })

  it("plays a sound when interacting within range", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const input = { consume: (_action: string) => true }
    const roomState = createRoomState()
    roomState.replaceInteractionPoint({
      x: 0,
      y: 0,
      radius: 1,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    })
    const sound = { play: vi.fn() }

    const system = createInteractionSystem(player, input, roomState, sound)
    system(world, 0)

    expect(sound.play).toHaveBeenCalledTimes(1)
  })

  it("skips sound when interacting out of range", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 10, y: 10 })
    const input = { consume: (_action: string) => true }
    const roomState = createRoomState()
    roomState.replaceInteractionPoint({
      x: 0,
      y: 0,
      radius: 1,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    })
    const sound = { play: vi.fn() }

    const system = createInteractionSystem(player, input, roomState, sound)
    system(world, 0)

    expect(sound.play).not.toHaveBeenCalled()
  })

  it("does not consume interaction input when no interaction target is in range", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 10, y: 10 })
    const input = { consume: vi.fn(() => true) }
    const roomState = createRoomState()
    roomState.replaceInteractionPoint({
      x: 0,
      y: 0,
      radius: 1,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    })
    const sound = { play: vi.fn() }

    const system = createInteractionSystem(player, input, roomState, sound)
    system(world, 0)

    expect(input.consume).not.toHaveBeenCalled()
  })

  it("does not play the bell sound when a fixture is currently targeted", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const input = { consume: (_action: string) => true }
    const roomState = createRoomState()
    roomState.replaceInteractionPoint({
      x: 0,
      y: 0,
      radius: 1,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    })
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
    const sound = { play: vi.fn() }

    const system = createInteractionSystem(player, input, roomState, sound)
    system(world, 0)

    expect(sound.play).not.toHaveBeenCalled()
  })

  it("starts talking to an npc when interacting within range", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 352, y: 264 })
    const input = { consume: (_action: string) => true }
    const roomState = createRoomState()
    roomState.replaceNpcs([
      {
        id: "manager",
        name: "Manager",
        mapKey: "hallway",
        x: 352,
        y: 256,
        width: 32,
        height: 32,
      },
    ])
    const sound = { play: vi.fn() }
    const conversation = { startConversation: vi.fn() }

    const system = createInteractionSystem(
      player,
      input,
      roomState,
      sound,
      conversation,
    )
    system(world, 0)

    expect(roomState.activeNpcId).toBe("manager")
    expect(conversation.startConversation).toHaveBeenCalledWith({
      id: "manager",
      name: "Manager",
      mapKey: "hallway",
      x: 352,
      y: 256,
      width: 32,
      height: 32,
    })
    expect(sound.play).not.toHaveBeenCalled()
  })

  it("does not start talking to an npc when interacting out of range", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 352, y: 300 })
    const input = { consume: (_action: string) => true }
    const roomState = createRoomState()
    roomState.replaceNpcs([
      {
        id: "manager",
        name: "Manager",
        mapKey: "hallway",
        x: 352,
        y: 256,
        width: 32,
        height: 32,
      },
    ])
    const sound = { play: vi.fn() }

    const system = createInteractionSystem(player, input, roomState, sound)
    system(world, 0)

    expect(roomState.activeNpcId).toBeNull()
  })
})

it.each(["room-1", "room-2"])(
  "hands %s to the waiting guest and records payment only once",
  (id) => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 544, y: 240 })
    const state = createRoomState()
    state.activeMapKey = "hallway"
    state.replaceNpcs([state.openingGuest.npc])
    const conversation = { startConversation: vi.fn() }
    const step = createInteractionSystem(
      player,
      { consume: () => true },
      state,
      { play: vi.fn() },
      conversation,
    )
    step(world, 0)
    expect(state.openingGuest.status).toBe("waiting")
    state.toggleRoomKey(id)
    step(world, 0)
    expect(state.openingGuest).toMatchObject({
      status: "walking",
      assignedRoomId: id,
    })
    expect(state.rooms.find((room) => room.id === id)).toMatchObject({
      keyHolder: "guest",
      occupiedGuestId: "guest",
    })
    expect(state.payments).toEqual([
      { guestId: "guest", roomId: id, amount: 50 },
    ])
    expect(state.toggleRoomKey(id)).toBe(false)
    state.toggleRoomKey(id === "room-1" ? "room-2" : "room-1")
    step(world, 0)
    expect(state.payments).toHaveLength(1)
    expect(state.rooms.filter((room) => room.occupiedGuestId)).toHaveLength(1)
  },
)
