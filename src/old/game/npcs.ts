import type { CollisionWall } from "@/src/old/ecs/systems/movement"
import type { RoomNpc } from "@/src/old/game/roomState"

export const getNpcCollisionWall = (npc: RoomNpc): CollisionWall => ({
  x: npc.x - npc.width / 4,
  y: npc.y - npc.height / 4,
  width: npc.width / 2,
  height: npc.height / 4,
})
