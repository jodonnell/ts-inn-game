import { createKeyRackStore } from "@/src/old/render/keyRack"
import { type InputState } from "@/src/old/ecs/systems/movement"
import {
  createGameTimeState,
  type GameTimeState,
} from "@/src/old/ecs/systems/time"
import { createGameWorld, type GameWorld } from "@/src/old/ecs/world"
import { spawnPlayer } from "@/src/old/ecs/entities/player"
import type { FixtureCleaningInput } from "@/src/old/ecs/systems/fixtureCleaning"
import type {
  InteractionInput,
  InteractionSound,
} from "@/src/old/ecs/systems/interaction"
import { installDebugPerfOverlay } from "@/src/old/debug/perf"
import { createGameInputState } from "@/src/old/input/actions"
import { createGamepadInputAdapter } from "@/src/old/input/gamepad"
import { createKeyboardInputAdapter } from "@/src/old/input/keyboard"
import {
  createInputRouter,
  type RoutedGameInputState,
} from "@/src/old/input/router"
import { createCameraAdapter } from "@/src/old/render/camera"
import { createCleaningProgressStore } from "@/src/old/render/cleaningProgress"
import { createPromptStore } from "@/src/old/render/interactionPrompt"
import { createTimeDisplayStore } from "@/src/old/render/timeDisplay"
import {
  createPixiApp,
  createPixiRenderStore,
  loadFixtureTextures,
  loadTilesetTextures,
  loadManagerSpritesheet,
  SAFE_FRAME_HEIGHT,
  SAFE_FRAME_WIDTH,
  type SafeFrameLayout,
} from "@/src/old/render/pixi"
import { createNightOverlayStore } from "@/src/old/render/nightOverlay"
import { createRoomLoader } from "@/src/old/game/roomLoader"
import { createRoomState, type RoomState } from "@/src/old/game/roomState"
import {
  createConversationStarter,
  createConversationState,
} from "@/src/old/game/conversation"
import { createGameText, getGameLocale } from "@/src/old/game/localization"
import { createConversationDialogStore } from "@/src/old/render/conversationDialog"
import innMap from "@/assets/maps/inn.json"
import type { TiledMap } from "@/src/old/maps/tiled"
import { guestRoomMaps } from "@/src/old/game/roomContent"
import dripSfx from "@/assets/sfx/drip.wav"
import bellSfx from "@/assets/sfx/bell.mp3"
import { createPixiMultiTilesetSpriteFactory } from "@/src/old/render/tilemap"
import { getE2EMapFixture } from "@/src/old/test-fixtures/e2eMaps"
import { getFixtureAssetSources } from "@/src/old/render/fixtureAssets"
import type { Application } from "pixi.js"
import { Container } from "pixi.js"
import { Howl } from "howler"

export type GameState = {
  app: Application
  safeFrameLayout: SafeFrameLayout
  world: GameWorld
  player: number
  input: RoutedGameInputState & InputState & InteractionInput
  cleaningInput: FixtureCleaningInput
  camera: ReturnType<typeof createCameraAdapter>
  cleaningProgressStore: ReturnType<typeof createCleaningProgressStore>
  keyRackStore: ReturnType<typeof createKeyRackStore>
  promptStore: ReturnType<typeof createPromptStore>
  timeDisplayStore: ReturnType<typeof createTimeDisplayStore>
  nightOverlayStore: ReturnType<typeof createNightOverlayStore>
  conversationDialogStore: ReturnType<typeof createConversationDialogStore>
  gameTime: GameTimeState
  roomState: RoomState
  roomLoader: ReturnType<typeof createRoomLoader>
  renderStore: ReturnType<typeof createPixiRenderStore>
  dripSound: InteractionSound
  bellSound: InteractionSound
  conversationState: ReturnType<typeof createConversationState>
  conversationStarter: ReturnType<typeof createConversationStarter>
}

const getSearchParams = () => {
  if (typeof window === "undefined") return new URLSearchParams()
  return new URLSearchParams(window.location.search)
}

export const initializeGame = async (): Promise<GameState> => {
  const { app, safeFrame, safeFrameLayout } = await createPixiApp()
  if (import.meta.env.DEV) installDebugPerfOverlay(app)
  const assetBase = import.meta.env.DEV ? "../.." : "."

  const spritesheet = await loadManagerSpritesheet()
  await loadFixtureTextures(getFixtureAssetSources())
  const worldContainer = new Container()
  const dialogContainer = new Container()
  const uiContainer = new Container()
  const overlayContainer = new Container()
  safeFrame.addChild(worldContainer)
  safeFrame.addChild(dialogContainer)
  app.stage.addChild(overlayContainer)
  app.stage.addChild(uiContainer)
  const world = createGameWorld()
  const player = spawnPlayer(world, { x: 0, y: 0 })
  const rawInput = createGameInputState({
    adapters: [createKeyboardInputAdapter(), createGamepadInputAdapter()],
  })
  const input = createInputRouter(rawInput)
  const cleaningInput: FixtureCleaningInput = {
    isHeld: input.isHeld,
  }
  const camera = createCameraAdapter(
    { width: SAFE_FRAME_WIDTH, height: SAFE_FRAME_HEIGHT },
    worldContainer,
  )
  const cleaningProgressStore = createCleaningProgressStore(worldContainer)
  const promptStore = createPromptStore(worldContainer)
  const timeDisplayStore = createTimeDisplayStore(uiContainer)
  const nightOverlayStore = createNightOverlayStore(overlayContainer)
  const conversationDialogStore = createConversationDialogStore(dialogContainer)
  const gameTime = createGameTimeState()
  const roomState = createRoomState()
  const dripSound = new Howl({ src: [dripSfx], volume: 0.25 })
  const bellSound = new Howl({ src: [bellSfx] })
  const conversationState = createConversationState()
  const params = getSearchParams()
  const locale = getGameLocale(
    params.get("locale") ?? globalThis.window?.navigator?.language,
  )
  const conversationStarter = createConversationStarter(
    conversationState,
    input,
    createGameText(locale),
  )
  const mapContainer = new Container()
  const actorContainer = new Container()
  const foregroundMapContainer = new Container()
  worldContainer.addChild(mapContainer)
  worldContainer.addChild(actorContainer)
  worldContainer.addChild(foregroundMapContainer)
  const keyRackStore = createKeyRackStore(actorContainer)
  const renderStore = createPixiRenderStore(app, spritesheet, actorContainer)
  const defaultMapsByKey = {
    inn: innMap as TiledMap,
    ...guestRoomMaps,
  }
  const fixtureName = params.has("e2e") ? params.get("fixture") : null
  const fixtureMaps = fixtureName ? getE2EMapFixture(fixtureName) : null
  const mapsByKey = fixtureMaps ?? defaultMapsByKey
  const initialMapKey = fixtureMaps ? "tiledRoom" : "hallway"
  const tilesetBaseByKey = {
    inn: `${assetBase}/assets/maps`,
    room: `${assetBase}/assets/tiled`,
    room1: `${assetBase}/assets/maps`,
    hallway: `${assetBase}/assets/tiled`,
  }
  const tileSpriteFactories = Object.fromEntries(
    await Promise.all(
      Object.entries(mapsByKey).map(async ([key, map]) => {
        const textures = await loadTilesetTextures({
          tilesets: map.tilesets,
          tilesetBasePath:
            tilesetBaseByKey[key as keyof typeof tilesetBaseByKey],
        })
        return [
          key,
          createPixiMultiTilesetSpriteFactory(
            textures,
            map.tilewidth,
            map.tileheight,
          ),
        ] as const
      }),
    ),
  )
  const roomLoader = createRoomLoader({
    mapsByKey,
    player,
    mapContainer,
    foregroundMapContainer,
    tileSpriteFactories,
    roomState,
    camera,
  })
  roomLoader(initialMapKey)

  return {
    app,
    safeFrameLayout,
    world,
    player,
    input,
    cleaningInput,
    camera,
    cleaningProgressStore,
    promptStore,
    keyRackStore,
    timeDisplayStore,
    nightOverlayStore,
    conversationDialogStore,
    gameTime,
    roomState,
    roomLoader,
    renderStore,
    bellSound,
    dripSound,
    conversationState,
    conversationStarter,
  }
}
