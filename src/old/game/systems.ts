import { createKeyRackSystem } from "@/src/old/render/keyRack"
import {
  createInputSystem,
  createMovementSystem,
} from "@/src/old/ecs/systems/movement"
import { createFixtureCleaningSystem } from "@/src/old/ecs/systems/fixtureCleaning"
import { createFixtureTargetingSystem } from "@/src/old/ecs/systems/fixtureTargeting"
import { createInteractionSystem } from "@/src/old/ecs/systems/interaction"
import type { RenderSystem, SimulationSystem } from "@/src/old/ecs/systems/loop"
import { createTeleportSystem } from "@/src/old/ecs/systems/teleport"
import { createTimeSystem } from "@/src/old/ecs/systems/time"
import { createConversationSystem } from "@/src/old/game/conversation"
import { createOpeningGuestSystem } from "@/src/old/game/openingGuest"
import type { GameState } from "@/src/old/game/gameState"
import { createCameraFollowSystem } from "@/src/old/render/camera"
import { createCleaningProgressSystem } from "@/src/old/render/cleaningProgress"
import { createFixtureRenderSystem } from "@/src/old/render/fixtureRender"
import { createInteractionPromptSystem } from "@/src/old/render/interactionPrompt"
import { createNightOverlaySystem } from "@/src/old/render/nightOverlay"
import { createNpcRenderSystem } from "@/src/old/render/npcRender"
import { createPlayerRenderSystem } from "@/src/old/render/playerRender"
import { createTimeDisplaySystem } from "@/src/old/render/timeDisplay"
import { createConversationDialogSystem } from "@/src/old/render/conversationDialog"
import { createInputFlushSystem } from "@/src/old/input/router"

export type GameSystems = {
  simulationSystems: SimulationSystem[]
  renderSystems: RenderSystem[]
}

export const createGameSystems = (state: GameState): GameSystems => ({
  simulationSystems: [
    createInputSystem(state.player, state.input),
    createConversationSystem(
      state.conversationState,
      state.input,
      (outcome) => {
        if (outcome === "guestTurnedAway") {
          state.roomState.turnAwayOpeningGuest()
        }
        state.roomState.setActiveNpcId(null)
      },
    ),
    createMovementSystem(state.player, state.roomState.collisionWalls),
    createInteractionSystem(
      state.player,
      state.input,
      state.roomState,
      state.bellSound,
      state.conversationStarter,
    ),
    createTeleportSystem(
      state.player,
      state.roomState.teleportState,
      state.input,
      state.roomLoader,
    ),
    createTimeSystem(state.gameTime),
    createOpeningGuestSystem(state.roomState, state.bellSound),
    createFixtureTargetingSystem(state.player, state.roomState),
    createFixtureCleaningSystem(
      state.player,
      state.cleaningInput,
      state.roomState,
    ),
    createInputFlushSystem(state.input),
  ],
  renderSystems: [
    createNightOverlaySystem(state.gameTime, state.nightOverlayStore, {
      sizeProvider: () => ({
        width: state.app.screen.width,
        height: state.app.screen.height,
      }),
    }),
    createCameraFollowSystem(state.player, state.camera),
    createPlayerRenderSystem(state.player, state.renderStore),
    createFixtureRenderSystem(
      state.roomState,
      state.renderStore.fixtureStore,
      state.dripSound,
    ),
    createKeyRackSystem(state.player, state.roomState, state.keyRackStore),
    createNpcRenderSystem(state.roomState, state.renderStore.npcStore),
    createCleaningProgressSystem(
      state.player,
      state.roomState,
      state.cleaningProgressStore,
    ),
    createInteractionPromptSystem(
      state.player,
      state.promptStore,
      state.roomState,
    ),
    createTimeDisplaySystem(state.gameTime, state.timeDisplayStore),
    createConversationDialogSystem(
      state.conversationState,
      state.conversationDialogStore,
    ),
  ],
})
