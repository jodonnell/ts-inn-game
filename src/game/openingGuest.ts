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
