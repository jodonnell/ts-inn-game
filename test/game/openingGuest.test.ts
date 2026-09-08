import { expect, it, vi } from "vitest"
import { createRoomState } from "@/src/game/roomState"
import { createGameWorld } from "@/src/ecs/world"
import { createOpeningGuestSystem } from "@/src/game/openingGuest"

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
