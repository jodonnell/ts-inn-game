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
    if (guest.status === "walking" && room.activeNpcId !== guest.npc.id) {
      const assigned = room.rooms.find(
        (candidate) => candidate.id === guest.assignedRoomId,
      )!
      const firstRoom = assigned.id === "room-1"
      const doorX = firstRoom ? 128 : 384
      const npc = guest.npc
      const inHallway = npc.mapKey === "hallway"
      const target = inHallway
        ? { x: doorX, y: 256 }
        : { x: firstRoom ? 288 : 96, y: firstRoom ? 352 : 224 }
      const dx = target.x - npc.x
      const dy = target.y - npc.y
      const remaining = Math.hypot(dx, dy)
      const distance = 80 * Math.max(0, _dt)
      if (remaining > distance) {
        npc.x += (dx / remaining) * distance
        npc.y += (dy / remaining) * distance
      } else if (inHallway) {
        npc.mapKey = assigned.mapKey
        npc.x = firstRoom ? 288 : 96
        npc.y = firstRoom ? 256 : 96
      } else {
        npc.x = target.x
        npc.y = target.y
        guest.status = "staying"
      }
    }
    const walls = room.collisionWalls.filter(
      (wall) => wall !== guest.collisionWall,
    )
    const visible = room.activeMapKey === guest.npc.mapKey
    guest.collisionWall = visible ? getNpcCollisionWall(guest.npc) : undefined
    room.replaceNpcs(visible ? [guest.npc] : [])
    room.replaceCollisionWalls(
      guest.collisionWall ? [...walls, guest.collisionWall] : walls,
    )
  }
