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
