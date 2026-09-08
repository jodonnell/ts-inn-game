import { createKeyRackSystem } from "@/src/render/keyRack"
import { describe, expect, it, vi } from "vitest"
import { createGameSystems } from "@/src/game/systems"
import type { GameState } from "@/src/game/gameState"
import {
  createInputSystem,
  createMovementSystem,
} from "@/src/ecs/systems/movement"
import { createFixtureCleaningSystem } from "@/src/ecs/systems/fixtureCleaning"
import { createFixtureTargetingSystem } from "@/src/ecs/systems/fixtureTargeting"
import { createInteractionSystem } from "@/src/ecs/systems/interaction"
import { createTeleportSystem } from "@/src/ecs/systems/teleport"
import { createTimeSystem } from "@/src/ecs/systems/time"
import { createConversationSystem } from "@/src/game/conversation"
import { createNpcScheduleSystem } from "@/src/game/npcSchedule"
import { createCameraFollowSystem } from "@/src/render/camera"
import { createCleaningProgressSystem } from "@/src/render/cleaningProgress"
import { createFixtureRenderSystem } from "@/src/render/fixtureRender"
import { createInteractionPromptSystem } from "@/src/render/interactionPrompt"
import { createPlayerRenderSystem } from "@/src/render/playerRender"
import { createNightOverlaySystem } from "@/src/render/nightOverlay"
import { createNpcRenderSystem } from "@/src/render/npcRender"
import { createTimeDisplaySystem } from "@/src/render/timeDisplay"
import { createConversationDialogSystem } from "@/src/render/conversationDialog"
import { createInputFlushSystem } from "@/src/input/router"

const keyRackSystem = vi.fn()
vi.mock("@/src/render/keyRack", () => ({
  createKeyRackSystem: vi.fn(() => keyRackSystem),
}))

const inputSystem = vi.fn()
const movementSystem = vi.fn()
const teleportSystem = vi.fn()
const timeSystem = vi.fn()
const fixtureTargetingSystem = vi.fn()
const fixtureCleaningSystem = vi.fn()
const interactionSystem = vi.fn()
const conversationSystem = vi.fn()
const npcScheduleSystem = vi.fn()
const nightOverlaySystem = vi.fn()
const cameraSystem = vi.fn()
const playerRenderSystem = vi.fn()
const fixtureRenderSystem = vi.fn()
const npcRenderSystem = vi.fn()
const cleaningProgressSystem = vi.fn()
const promptSystem = vi.fn()
const timeDisplaySystem = vi.fn()
const conversationDialogSystem = vi.fn()
const inputFlushSystem = vi.fn()

vi.mock("@/src/ecs/systems/movement", () => ({
  createInputSystem: vi.fn(() => inputSystem),
  createMovementSystem: vi.fn(() => movementSystem),
}))

vi.mock("@/src/ecs/systems/fixtureCleaning", () => ({
  createFixtureCleaningSystem: vi.fn(() => fixtureCleaningSystem),
}))

vi.mock("@/src/ecs/systems/fixtureTargeting", () => ({
  createFixtureTargetingSystem: vi.fn(() => fixtureTargetingSystem),
}))

vi.mock("@/src/ecs/systems/interaction", () => ({
  createInteractionSystem: vi.fn(() => interactionSystem),
}))

vi.mock("@/src/ecs/systems/teleport", () => ({
  createTeleportSystem: vi.fn(() => teleportSystem),
}))

vi.mock("@/src/ecs/systems/time", () => ({
  createTimeSystem: vi.fn(() => timeSystem),
}))

vi.mock("@/src/game/conversation", () => ({
  createConversationSystem: vi.fn(() => conversationSystem),
}))

vi.mock("@/src/game/npcSchedule", () => ({
  createNpcScheduleSystem: vi.fn(() => npcScheduleSystem),
}))

vi.mock("@/src/render/camera", () => ({
  createCameraFollowSystem: vi.fn(() => cameraSystem),
}))

vi.mock("@/src/render/cleaningProgress", () => ({
  createCleaningProgressSystem: vi.fn(() => cleaningProgressSystem),
}))

vi.mock("@/src/render/fixtureRender", () => ({
  createFixtureRenderSystem: vi.fn(() => fixtureRenderSystem),
}))

vi.mock("@/src/render/interactionPrompt", () => ({
  createInteractionPromptSystem: vi.fn(() => promptSystem),
}))

vi.mock("@/src/render/playerRender", () => ({
  createPlayerRenderSystem: vi.fn(() => playerRenderSystem),
}))

vi.mock("@/src/render/nightOverlay", () => ({
  createNightOverlaySystem: vi.fn(() => nightOverlaySystem),
}))

vi.mock("@/src/render/npcRender", () => ({
  createNpcRenderSystem: vi.fn(() => npcRenderSystem),
}))

vi.mock("@/src/render/timeDisplay", () => ({
  createTimeDisplaySystem: vi.fn(() => timeDisplaySystem),
}))

vi.mock("@/src/render/conversationDialog", () => ({
  createConversationDialogSystem: vi.fn(() => conversationDialogSystem),
}))

vi.mock("@/src/input/router", () => ({
  createInputFlushSystem: vi.fn(() => inputFlushSystem),
}))

describe("game systems", () => {
  it("builds simulation and render systems separately", () => {
    const state = {
      player: 1,
      input: {
        consume: vi.fn(),
        getMovement: vi.fn(),
        isHeld: vi.fn(),
        update: vi.fn(),
        dispose: vi.fn(),
        flushQueuedActions: vi.fn(),
      },
      roomState: {
        collisionWalls: [],
        teleportState: { zones: [] },
        fixtures: [],
        setActiveNpcId: vi.fn(),
      },
      roomLoader: vi.fn(),
      managerSchedule: {},
      gameTime: { minutes: 0, daysPassed: 0 },
      cleaningInput: { isHeld: vi.fn() },
      bellSound: { play: vi.fn() },
      conversationState: {},
      conversationStarter: { startConversation: vi.fn() },
      nightOverlayStore: {},
      app: { screen: { width: 800, height: 600 } },
      camera: {},
      renderStore: { fixtureStore: {}, npcStore: {} },
      cleaningProgressStore: {},
      promptStore: {},
      keyRackStore: {},
      timeDisplayStore: {},
      conversationDialogStore: {},
    } as unknown as GameState

    const systems = createGameSystems(state)
    expect(createKeyRackSystem).toHaveBeenCalledWith(
      state.player,
      state.roomState,
      state.keyRackStore,
    )

    expect(systems.simulationSystems).toEqual([
      inputSystem,
      conversationSystem,
      movementSystem,
      interactionSystem,
      teleportSystem,
      timeSystem,
      npcScheduleSystem,
      fixtureTargetingSystem,
      fixtureCleaningSystem,
      inputFlushSystem,
    ])
    expect(systems.renderSystems).toEqual([
      nightOverlaySystem,
      cameraSystem,
      playerRenderSystem,
      fixtureRenderSystem,
      keyRackSystem,
      npcRenderSystem,
      cleaningProgressSystem,
      promptSystem,
      timeDisplaySystem,
      conversationDialogSystem,
    ])

    const [, , nightOverlayOptions] =
      vi.mocked(createNightOverlaySystem).mock.calls[0] ?? []
    expect(nightOverlayOptions.sizeProvider()).toEqual({
      width: 800,
      height: 600,
    })

    expect(vi.mocked(createInputSystem)).toHaveBeenCalledWith(1, state.input)
    expect(vi.mocked(createConversationSystem)).toHaveBeenCalledWith(
      state.conversationState,
      state.input,
      expect.any(Function),
    )
    const [, , onConversationClose] =
      vi.mocked(createConversationSystem).mock.calls[0] ?? []
    onConversationClose()
    expect(state.roomState.setActiveNpcId).toHaveBeenCalledWith(null)
    expect(vi.mocked(createMovementSystem)).toHaveBeenCalledWith(
      1,
      state.roomState.collisionWalls,
    )
    expect(vi.mocked(createTeleportSystem)).toHaveBeenCalledWith(
      1,
      state.roomState.teleportState,
      state.input,
      state.roomLoader,
    )
    expect(vi.mocked(createTimeSystem)).toHaveBeenCalledWith(state.gameTime)
    expect(vi.mocked(createNpcScheduleSystem)).toHaveBeenCalledWith({
      gameTime: state.gameTime,
      roomState: state.roomState,
      scheduleState: state.managerSchedule,
      getCurrentMapKey: state.roomLoader.getCurrentMapKey,
    })
    expect(vi.mocked(createFixtureTargetingSystem)).toHaveBeenCalledWith(
      1,
      state.roomState,
    )
    expect(vi.mocked(createFixtureCleaningSystem)).toHaveBeenCalledWith(
      1,
      state.cleaningInput,
      state.roomState,
    )
    expect(vi.mocked(createInteractionSystem)).toHaveBeenCalledWith(
      1,
      state.input,
      state.roomState,
      state.bellSound,
      state.conversationStarter,
    )
    expect(vi.mocked(createInputFlushSystem)).toHaveBeenCalledWith(state.input)
    expect(vi.mocked(createCameraFollowSystem)).toHaveBeenCalledWith(
      1,
      state.camera,
    )
    expect(vi.mocked(createPlayerRenderSystem)).toHaveBeenCalledWith(
      1,
      state.renderStore,
    )
    expect(vi.mocked(createFixtureRenderSystem)).toHaveBeenCalledWith(
      state.roomState,
      state.renderStore.fixtureStore,
    )
    expect(vi.mocked(createNpcRenderSystem)).toHaveBeenCalledWith(
      state.roomState,
      state.renderStore.npcStore,
    )
    expect(vi.mocked(createCleaningProgressSystem)).toHaveBeenCalledWith(
      1,
      state.roomState,
      state.cleaningProgressStore,
    )
    expect(vi.mocked(createInteractionPromptSystem)).toHaveBeenCalledWith(
      1,
      state.promptStore,
      state.roomState,
    )
    expect(vi.mocked(createTimeDisplaySystem)).toHaveBeenCalledWith(
      state.gameTime,
      state.timeDisplayStore,
    )
    expect(vi.mocked(createConversationDialogSystem)).toHaveBeenCalledWith(
      state.conversationState,
      state.conversationDialogStore,
    )
  })
})
