import { Position } from "@/src/old/ecs/components"
import type { CollisionWall } from "@/src/old/ecs/systems/movement"
import type { InteractionPoint } from "@/src/old/game/fixtureInteraction"
import type { TiledMap, TiledTileLayer } from "@/src/old/maps/tiled"
import {
  extractCollisionWalls,
  extractFixturePlacements,
  extractTeleportZones,
  findInteractionPoint,
  findSpawnPoint,
} from "@/src/old/maps/tiled"
import {
  createDefaultCollisionWalls,
  createDisabledInteractionPoint,
} from "@/src/old/game/fixtures"
import type { CameraLike, CameraRect } from "@/src/old/render/camera"
import type { RoomFixture, RoomState } from "@/src/old/game/roomState"
import type {
  TileSpriteFactory,
  TileSpriteLike,
} from "@/src/old/render/tilemap"
import { renderTileLayer } from "@/src/old/render/tilemap"

export type RoomRegistry = Record<string, TiledMap>

export type MapContainerLike<TSprite> = {
  addChild: (sprite: TSprite) => void
  removeChildren: () => void
}

type RoomLoaderOptions<TSprite extends TileSpriteLike> = {
  mapsByKey: RoomRegistry
  player: number
  mapContainer: MapContainerLike<TSprite>
  foregroundMapContainer?: MapContainerLike<TSprite>
  tileSpriteFactories: Record<string, TileSpriteFactory<TSprite>>
  roomState: RoomState
  fallbackSpawn?: { x: number; y: number }
  interactionId?: string
  fallbackCollisionWalls?: CollisionWall[]
  fallbackInteractionPoint?: InteractionPoint
  camera?: CameraLike
}

export type RoomLoader = ((mapKey: string, spawnId?: string) => boolean) & {
  getCurrentMapKey: () => string | null
  unloadRoom: () => void
}

export const createRoomLoader = <TSprite extends TileSpriteLike>({
  mapsByKey,
  player,
  mapContainer,
  foregroundMapContainer,
  tileSpriteFactories,
  roomState,
  fallbackSpawn,
  interactionId,
  fallbackCollisionWalls,
  fallbackInteractionPoint,
  camera,
}: RoomLoaderOptions<TSprite>) => {
  const spawnFallback = fallbackSpawn ?? { x: 200, y: 200 }
  const interactionFallback =
    fallbackInteractionPoint ?? createDisabledInteractionPoint()
  const collisionFallback =
    fallbackCollisionWalls ?? createDefaultCollisionWalls()
  const interactionKey = interactionId ?? "bell"
  const topMapContainer = foregroundMapContainer ?? mapContainer
  const clearMapContainers = () => {
    mapContainer.removeChildren()
    if (topMapContainer !== mapContainer) {
      topMapContainer.removeChildren()
    }
  }
  let activeMapKey: string | null = null

  const resolveMapBounds = (map: TiledMap): CameraRect => ({
    x: 0,
    y: 0,
    width: map.width * map.tilewidth,
    height: map.height * map.tileheight,
  })
  const emptyBounds: CameraRect = {
    x: 0,
    y: 0,
    width: 1,
    height: 1,
  }

  const buildRoomFixtures = (map: TiledMap): RoomFixture[] =>
    extractFixturePlacements(map).map((fixture) => ({
      ...fixture,
      state: fixture.initiallyClean ? "clean" : "dirty",
      progressMs: 0,
    }))

  const unloadRoom = () => {
    activeMapKey = null
    roomState.activeMapKey = null
    clearMapContainers()
    roomState.replaceCollisionWalls(collisionFallback)
    roomState.replaceInteractionPoint(interactionFallback)
    roomState.replaceFixtures([])
    roomState.projectNpcs(null)
    roomState.replaceTeleportZones([])
    camera?.setBounds(emptyBounds)
  }

  const loadRoom = ((mapKey, spawnId) => {
    if (mapKey === activeMapKey) return false
    if (activeMapKey) loadRoom.unloadRoom()
    const map = mapsByKey[mapKey]
    if (!map) return false
    const tileSpriteFactory = tileSpriteFactories[mapKey]
    if (!tileSpriteFactory) return false
    activeMapKey = mapKey
    roomState.activeMapKey = mapKey
    camera?.setBounds(resolveMapBounds(map))

    clearMapContainers()
    const tileLayers = map.layers.filter(
      (layer): layer is TiledTileLayer => layer.type === "tilelayer",
    )
    for (const layer of tileLayers) {
      const targetContainer =
        layer.name === "overhang" ? topMapContainer : mapContainer
      renderTileLayer(
        layer,
        map.tilewidth,
        map.tileheight,
        tileSpriteFactory,
        (sprite) => targetContainer.addChild(sprite),
      )
    }

    const spawn =
      (spawnId ? findSpawnPoint(map, spawnId) : null) ??
      findSpawnPoint(map, "player_spawn") ??
      spawnFallback
    Position.x[player] = spawn.x
    Position.y[player] = spawn.y

    let nextFixtures = roomState.fixturesByMap.get(mapKey)
    if (!nextFixtures) {
      nextFixtures = buildRoomFixtures(map)
      roomState.fixturesByMap.set(mapKey, nextFixtures)
    }
    const nextWalls = extractCollisionWalls(map)
    const fixtureWalls = nextFixtures
      .filter((fixture) => fixture.type !== "mud")
      .map(({ x, y, width, height }) => ({
        x,
        y,
        width,
        height,
      }))
    const collisionWalls = [
      ...(nextWalls.length > 0 ? nextWalls : collisionFallback),
      ...fixtureWalls,
    ]
    roomState.replaceCollisionWalls(collisionWalls)

    const nextInteraction =
      findInteractionPoint(map, interactionKey) ?? interactionFallback
    roomState.replaceInteractionPoint(nextInteraction)

    roomState.replaceFixtures(nextFixtures)
    roomState.projectNpcs(mapKey)
    roomState.replaceTeleportZones(extractTeleportZones(map))

    return true
  }) as RoomLoader

  loadRoom.unloadRoom = unloadRoom
  loadRoom.getCurrentMapKey = () => activeMapKey

  return loadRoom
}
