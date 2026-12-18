import { findKeyRackSlot } from "@/src/old/game/keys"
import type { InputAction } from "@/src/old/input/actions"
import { Position } from "@/src/old/ecs/components"
import type { GameWorld } from "@/src/old/ecs/world"
import {
  getCurrentInteractionPoint,
  isWithinInteractionRange,
} from "@/src/old/game/fixtureInteraction"
import type { ConversationStarter } from "@/src/old/game/conversation"
import { findNpcInInteractionRange } from "@/src/old/game/npcInteraction"
import type { RoomState } from "@/src/old/game/roomState"

export type InteractionInput = {
  consume: (action: InputAction) => boolean
}

export type InteractionSound = {
  play: () => void
}

const noopConversationStarter: ConversationStarter = {
  startConversation: () => {},
}

export const createInteractionSystem =
  (
    player: number,
    input: InteractionInput,
    roomState: RoomState,
    sound: InteractionSound,
    conversation: ConversationStarter = noopConversationStarter,
  ) =>
  (_world: GameWorld, _dt: number) => {
    void _world
    void _dt
    const playerX = Position.x[player]
    const playerY = Position.y[player]
    if (roomState.activeFixtureId) return
    const slot = findKeyRackSlot(roomState, playerX, playerY)
    if (slot) {
      if (input.consume("interact")) roomState.toggleRoomKey(slot.roomId)
      return
    }
    const npc = findNpcInInteractionRange(playerX, playerY, roomState.npcs)
    if (npc) {
      if (!input.consume("interact")) return
      if (npc.id === roomState.openingGuest.npc.id) roomState.handKeyToGuest()
      roomState.setActiveNpcId(npc.id)
      conversation.startConversation(npc)
      return
    }

    const interaction = getCurrentInteractionPoint(roomState)

    if (isWithinInteractionRange(playerX, playerY, interaction)) {
      if (!input.consume("interact")) return
      sound.play()
    }
  }
