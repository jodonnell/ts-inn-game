import type { GameWorld } from "@/src/ecs/world"
import type { InteractionSound } from "@/src/ecs/systems/interaction"
import type { RoomState } from "@/src/game/roomState"
import { getNpcCollisionWall } from "@/src/game/npcs"

export const createOpeningGuestSystem =
  (room: RoomState, bell: InteractionSound) =>
  (_world: GameWorld, _dt: number) => {
    void _world
    void _dt
    const guest = room.openingGuest
    if (!guest.bellRang) {
      bell.play()
      guest.bellRang = true
    }
    if (guest.status === "staying" && guest.assignedRoomId === "room-2") {
      const leak = room.fixturesByMap
        .get("room1")
        ?.find((fixture) => fixture.id === "leak-1")
      // Unvisited rooms retain their initial, uncontained leak.
      if (leak?.state !== "contained") {
        guest.inspectionSeconds += Math.max(0, _dt)
        if (guest.inspectionSeconds >= 3) guest.status = "returning"
      }
    } else if (
      (guest.status === "walking" || guest.status === "returning") &&
      room.activeNpcId !== guest.npc.id
    ) {
      const assigned = room.rooms.find(
        (candidate) => candidate.id === guest.assignedRoomId,
      )!
      const firstRoom = assigned.id === "room-1"
      const doorX = firstRoom ? 128 : 384
      const npc = guest.npc
      const inHallway = npc.mapKey === "hallway"
      const returning = guest.status === "returning"
      const target = returning
        ? inHallway
          ? { x: 544, y: 256 }
          : { x: 288, y: 256 }
        : inHallway
          ? { x: doorX, y: 256 }
          : { x: 288, y: 352 }
      const dx = target.x - npc.x
      const dy = target.y - npc.y
      const remaining = Math.hypot(dx, dy)
      const distance = 80 * Math.max(0, _dt)
      if (inHallway && remaining > 0 && distance > 0) {
        const fixtures = room.fixturesByMap.get("hallway") ?? []
        const traveled = Math.min(remaining, distance)
        const previousDistance = guest.mudDistance ?? 0
        const totalDistance = previousDistance + traveled
        const steps = Math.floor(totalDistance / 40)
        for (let index = 1; index <= steps; index++) {
          const nextStep = Math.min(traveled, index * 40 - previousDistance)
          fixtures.push({
            id: `guest-mud-${fixtures.filter((spot) => spot.type === "mud").length + 1}`,
            type: "mud",
            x: npc.x + (dx / remaining) * nextStep - 12,
            y: npc.y + (dy / remaining) * nextStep - 8,
            width: 24,
            height: 12,
            durationMs: 2000,
            state: "dirty",
            progressMs: 0,
          })
        }
        guest.mudDistance = totalDistance - steps * 40
        room.fixturesByMap.set("hallway", fixtures)
        if (room.activeMapKey === "hallway") room.replaceFixtures(fixtures)
      }
      if (remaining > distance) {
        npc.x += (dx / remaining) * distance
        npc.y += (dy / remaining) * distance
      } else if (returning && !inHallway) {
        npc.mapKey = "hallway"
        npc.x = doorX
        npc.y = 256
      } else if (returning) {
        npc.x = target.x
        npc.y = target.y
        guest.status = "complaining"
        npc.dialogKey = "guestComplaint"
      } else if (inHallway) {
        npc.mapKey = assigned.mapKey
        npc.x = 288
        npc.y = 256
      } else {
        npc.x = target.x
        npc.y = target.y
        guest.status = "staying"
      }
    }
    const walls = room.collisionWalls.filter(
      (wall) => wall !== guest.collisionWall,
    )
    const visible =
      guest.status !== "departed" && room.activeMapKey === guest.npc.mapKey
    guest.collisionWall = visible ? getNpcCollisionWall(guest.npc) : undefined
    room.replaceNpcs(visible ? [guest.npc] : [])
    room.replaceCollisionWalls(
      guest.collisionWall ? [...walls, guest.collisionWall] : walls,
    )
  }
