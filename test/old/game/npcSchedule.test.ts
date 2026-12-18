import { describe, expect, it } from "vitest"
import {
  createManagerScheduleState,
  createNpcScheduleSystem,
} from "@/src/old/game/npcSchedule"
import { createOpeningGuestSystem } from "@/src/old/game/openingGuest"
import { findNpcInInteractionRange } from "@/src/old/game/npcInteraction"
import { getNpcCollisionWall } from "@/src/old/game/npcs"
import { createGameTimeState } from "@/src/old/ecs/systems/time"
import { createRoomState } from "@/src/old/game/roomState"

describe("npc schedule", () => {
  it("walks the manager from the hallway post to the first hallway door when the day starts", () => {
    const roomState = createRoomState()
    const gameTime = createGameTimeState(4 * 60)
    const scheduleState = createManagerScheduleState()
    const system = createNpcScheduleSystem({
      gameTime,
      roomState,
      scheduleState,
      getCurrentMapKey: () => "hallway",
    })

    system({ entities: [] }, 1)

    expect(scheduleState.manager.mapKey).toBe("hallway")
    expect(scheduleState.manager.x).toBeLessThan(704)
    expect(scheduleState.manager.x).toBeGreaterThan(128)
    expect(scheduleState.manager.y).toBe(256)
    expect(roomState.npcs).toEqual([scheduleState.manager])
    expect(roomState.collisionWalls).toContainEqual({
      x: scheduleState.manager.x - 8,
      y: 248,
      width: 16,
      height: 8,
    })
  })

  it("uses the first hallway door and waits below the bed before 7:00am", () => {
    const roomState = createRoomState()
    const gameTime = createGameTimeState(4 * 60)
    const scheduleState = createManagerScheduleState()
    const system = createNpcScheduleSystem({
      gameTime,
      roomState,
      scheduleState,
      getCurrentMapKey: () => "room",
    })

    system({ entities: [] }, 10)
    system({ entities: [] }, 10)

    expect(scheduleState.manager).toEqual(
      expect.objectContaining({
        mapKey: "room",
        x: 448,
        y: 320,
      }),
    )
    expect(roomState.npcs).toEqual([scheduleState.manager])
  })

  it("returns the manager to the hallway post after 5:30am", () => {
    const roomState = createRoomState()
    const gameTime = createGameTimeState(5 * 60 + 30)
    const scheduleState = createManagerScheduleState()
    scheduleState.manager.mapKey = "room"
    scheduleState.manager.x = 448
    scheduleState.manager.y = 320
    const system = createNpcScheduleSystem({
      gameTime,
      roomState,
      scheduleState,
      getCurrentMapKey: () => "hallway",
    })

    system({ entities: [] }, 10)
    system({ entities: [] }, 10)

    expect(scheduleState.manager).toEqual(
      expect.objectContaining({
        mapKey: "hallway",
        x: 544,
        y: 256,
      }),
    )
    expect(roomState.npcs).toEqual([scheduleState.manager])
  })

  it("stops moving the manager while they are the active npc", () => {
    const roomState = createRoomState()
    const gameTime = createGameTimeState(4 * 60)
    const scheduleState = createManagerScheduleState()
    roomState.setActiveNpcId("manager")
    const system = createNpcScheduleSystem({
      gameTime,
      roomState,
      scheduleState,
      getCurrentMapKey: () => "hallway",
    })

    system({ entities: [] }, 1)

    expect(scheduleState.manager).toEqual(
      expect.objectContaining({
        mapKey: "hallway",
        x: 544,
        y: 256,
      }),
    )
  })

  it("preserves room collision walls when the manager transfers rooms", () => {
    const roomState = createRoomState()
    roomState.replaceCollisionWalls([{ x: 32, y: 320, width: 768, height: 32 }])
    const gameTime = createGameTimeState(4 * 60)
    const scheduleState = createManagerScheduleState()
    scheduleState.manager.mapKey = "room"
    scheduleState.manager.x = 448
    scheduleState.manager.y = 320
    const system = createNpcScheduleSystem({
      gameTime,
      roomState,
      scheduleState,
      getCurrentMapKey: () => "hallway",
    })

    system({ entities: [] }, 1)
    system({ entities: [] }, 1)

    expect(roomState.collisionWalls).toContainEqual({
      x: 32,
      y: 320,
      width: 768,
      height: 32,
    })
  })

  it("does not remove a map wall matching the old npc wall during transfer", () => {
    const roomState = createRoomState()
    const gameTime = createGameTimeState(5 * 60 + 30)
    const scheduleState = createManagerScheduleState()
    const system = createNpcScheduleSystem({
      gameTime,
      roomState,
      scheduleState,
      getCurrentMapKey: () => "hallway",
    })

    scheduleState.manager.x = 128
    scheduleState.manager.y = 256
    roomState.replaceCollisionWalls([{ x: 120, y: 248, width: 16, height: 8 }])
    system({ entities: [] }, 0)
    gameTime.minutes = 4 * 60
    system({ entities: [] }, 1)

    expect(roomState.collisionWalls).toContainEqual({
      x: 120,
      y: 248,
      width: 16,
      height: 8,
    })
  })
})

it.each([true, false])(
  "preserves both NPCs with manager first: %s",
  (managerFirst) => {
    const room = createRoomState()
    room.activeMapKey = "hallway"
    const wall = { x: 0, y: 0, width: 32, height: 32 }
    room.replaceCollisionWalls([wall])
    const schedule = createManagerScheduleState()
    schedule.manager.x = 300
    const manager = createNpcScheduleSystem({
      gameTime: createGameTimeState(4 * 60),
      roomState: room,
      scheduleState: schedule,
      getCurrentMapKey: () => room.activeMapKey,
    })
    const guest = createOpeningGuestSystem(room, { play: () => {} })
    const world = { entities: [] }
    const steps = managerFirst ? [manager, guest] : [guest, manager]
    for (const step of steps) step(world, 0)

    expect(room.npcs).toHaveLength(2)
    for (const npc of [schedule.manager, room.openingGuest.npc]) {
      expect(findNpcInInteractionRange(npc.x, npc.y, room.npcs)).toBe(npc)
    }
    room.setActiveNpcId("guest")
    manager(world, 0.5)
    expect(room.activeNpcId).toBe("guest")
    expect(room.collisionWalls).toEqual(
      expect.arrayContaining([
        wall,
        getNpcCollisionWall(schedule.manager),
        getNpcCollisionWall(room.openingGuest.npc),
      ]),
    )
    expect(room.collisionWalls).toHaveLength(3)

    room.turnAwayOpeningGuest()
    guest(world, 0)
    expect(room.npcs).toEqual([schedule.manager])
    expect(room.collisionWalls).toEqual([
      wall,
      getNpcCollisionWall(schedule.manager),
    ])
  },
)
