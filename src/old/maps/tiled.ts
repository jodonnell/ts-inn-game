import type { CollisionWall } from "@/src/old/ecs/systems/movement"
import type { InteractionPoint } from "@/src/old/game/fixtureInteraction"

export type TiledProperty = {
  name: string
  type: string
  value: unknown
}

export type TiledObject = {
  id: number
  name?: string
  type?: string
  x: number
  y: number
  width: number
  height: number
  properties?: TiledProperty[]
}

export type TiledTileLayer = {
  type: "tilelayer"
  name: string
  width: number
  height: number
  data: number[]
}

export type TiledObjectLayer = {
  type: "objectgroup"
  name: string
  objects: TiledObject[]
  offsetx?: number
  offsety?: number
}

export type TiledLayer = TiledTileLayer | TiledObjectLayer

export type TiledTilesetRef = {
  firstgid: number
  source?: string
}

export type TiledMap = {
  width: number
  height: number
  tilewidth: number
  tileheight: number
  layers: TiledLayer[]
  tilesets: TiledTilesetRef[]
}

export type TeleportZone = {
  x: number
  y: number
  width: number
  height: number
  targetMapKey: string
  spawnId?: string
  interactionRequired?: boolean
}

export type FixturePlacement = {
  initiallyClean?: boolean
  id: string
  type: string
  x: number
  y: number
  width: number
  height: number
  durationMs: number
}

export type TilePlacement = {
  x: number
  y: number
  tileId: number
}

export type TilesetResolution<
  TTileset extends TiledTilesetRef = TiledTilesetRef,
> = {
  tileset: TTileset
  tileId: number
}

const getObjectProperty = (object: TiledObject, name: string) =>
  object.properties?.find((property) => property.name === name)?.value

const resolveObjectPosition = (
  layer: TiledObjectLayer,
  object: TiledObject,
): { x: number; y: number } => ({
  x: object.x + (layer.offsetx ?? 0),
  y: object.y + (layer.offsety ?? 0),
})

export const buildTilePlacements = (
  layer: TiledTileLayer,
  tileWidth: number,
  tileHeight: number,
  firstGid: number,
): TilePlacement[] => {
  const placements: TilePlacement[] = []
  for (let index = 0; index < layer.data.length; index += 1) {
    const gid = layer.data[index]
    if (gid === 0) continue
    const tileId = gid - firstGid
    if (tileId < 0) continue
    const x = (index % layer.width) * tileWidth
    const y = Math.floor(index / layer.width) * tileHeight
    placements.push({ x, y, tileId })
  }
  return placements
}

export const resolveTilesetForGid = <TTileset extends TiledTilesetRef>(
  tilesets: TTileset[],
  gid: number,
): TilesetResolution<TTileset> | null => {
  if (gid <= 0) return null
  let match: TTileset | null = null
  for (const tileset of tilesets) {
    if (gid < tileset.firstgid) continue
    if (!match || tileset.firstgid > match.firstgid) {
      match = tileset
    }
  }
  if (!match) return null
  return { tileset: match, tileId: gid - match.firstgid }
}

export const parseTilesetImageSource = (tilesetXml: string): string | null => {
  const match = tilesetXml.match(/<image[^>]*source="([^"]+)"/)
  return match ? match[1] : null
}

export const extractCollisionWalls = (map: TiledMap): CollisionWall[] => {
  const walls: CollisionWall[] = []
  for (const layer of map.layers) {
    if (layer.type !== "objectgroup") continue
    for (const object of layer.objects) {
      const collisionFlag = getObjectProperty(object, "collision")
      const collidableFlag = getObjectProperty(object, "collidable")
      const shouldCollide = collisionFlag === true || collidableFlag === true
      if (!shouldCollide) continue
      if (object.width <= 0 || object.height <= 0) continue
      const position = resolveObjectPosition(layer, object)
      walls.push({
        x: position.x,
        y: position.y,
        width: object.width,
        height: object.height,
      })
    }
  }
  return walls
}

export const findSpawnPoint = (
  map: TiledMap,
  spawnId: string,
): { x: number; y: number } | null => {
  for (const layer of map.layers) {
    if (layer.type !== "objectgroup") continue
    const match = layer.objects.find((object) => {
      if (object.name === spawnId || object.type === spawnId) return true
      const spawnProperty = getObjectProperty(object, "player_spawn")
      if (typeof spawnProperty !== "string") return false
      if (spawnId === "player_spawn") return true
      return spawnProperty === spawnId
    })
    if (match) {
      const position = resolveObjectPosition(layer, match)
      return { x: position.x, y: position.y + match.height }
    }
  }
  return null
}

export const findInteractionPoint = (
  map: TiledMap,
  interactionId: string,
): InteractionPoint | null => {
  for (const layer of map.layers) {
    if (layer.type !== "objectgroup") continue
    const match = layer.objects.find(
      (object) => getObjectProperty(object, "interaction") === interactionId,
    )
    if (!match) continue
    const position = resolveObjectPosition(layer, match)
    const radius = Math.max(match.width, match.height) / 2
    const centerX = position.x + match.width / 2
    const centerY = position.y + match.height / 2
    return {
      x: centerX,
      y: centerY,
      radius,
      offsetY: 16,
      bounds: {
        x: position.x,
        y: position.y,
        width: match.width,
        height: match.height,
      },
    }
  }
  return null
}

export const extractTeleportZones = (map: TiledMap): TeleportZone[] => {
  const zones: TeleportZone[] = []
  for (const layer of map.layers) {
    if (layer.type !== "objectgroup") continue
    for (const object of layer.objects) {
      const targetMapKey = getObjectProperty(object, "teleport")
      if (typeof targetMapKey !== "string") continue
      if (object.width <= 0 || object.height <= 0) continue
      const position = resolveObjectPosition(layer, object)
      const zone: TeleportZone = {
        x: position.x,
        y: position.y,
        width: object.width,
        height: object.height,
        targetMapKey,
      }
      const spawnId = getObjectProperty(object, "teleport_spawn")
      if (typeof spawnId === "string") {
        zone.spawnId = spawnId
      }
      const interactionRequired = getObjectProperty(
        object,
        "interactionRequired",
      )
      if (interactionRequired === true) {
        zone.interactionRequired = true
      }
      zones.push(zone)
    }
  }
  return zones
}

export const extractFixturePlacements = (map: TiledMap): FixturePlacement[] => {
  const fixtures: FixturePlacement[] = []
  for (const layer of map.layers) {
    if (layer.type !== "objectgroup") continue
    for (const object of layer.objects) {
      const type = getObjectProperty(object, "fixtureType")
      const id = getObjectProperty(object, "fixtureId")
      const durationMs = getObjectProperty(object, "durationMs")
      if (typeof type !== "string" || typeof id !== "string") continue
      if (typeof durationMs !== "number") continue
      const position = resolveObjectPosition(layer, object)
      fixtures.push({
        ...(getObjectProperty(object, "initiallyClean") === true
          ? { initiallyClean: true }
          : {}),
        id,
        type,
        x: position.x,
        y: position.y,
        width: object.width,
        height: object.height,
        durationMs,
      })
    }
  }
  return fixtures
}
