import {
  AnimatedSprite,
  Application,
  Assets,
  Container,
  Rectangle,
  SCALE_MODES,
  Sprite,
  Spritesheet,
  Texture,
  TextureStyle,
} from "pixi.js"
import type { SpritesheetData } from "pixi.js"
import managerSheetData from "@/assets/spritesheets/manager-sheet.json"
import type { RenderStore, SpriteLike } from "@/src/old/render/playerRender"
import type {
  FixtureRenderStore,
  FixtureSpriteLike,
} from "@/src/old/render/fixtureRender"
import type { FixtureAsset } from "@/src/old/render/fixtureAssets"
import { getFixtureAssetKey } from "@/src/old/render/fixtureAssets"
import type { NpcRenderStore } from "@/src/old/render/npcRender"
import type { TiledTilesetRef } from "@/src/old/maps/tiled"
import { parseTilesetImageSource } from "@/src/old/maps/tiled"
import type { TilesetTexture } from "@/src/old/render/tilemap"

const base = import.meta.env.DEV ? "../.." : "."
const spritesheetData = managerSheetData as SpritesheetData
const rawTilesetModules = import.meta.glob("/assets/**/*.tsx", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>

export type PixiAppHandle = {
  app: Application
  safeFrame: Container
  safeFrameLayout: SafeFrameLayout
  destroy: () => void
}

export const SAFE_FRAME_WIDTH = 640
export const SAFE_FRAME_HEIGHT = 360

export type SafeFrame = {
  width: number
  height: number
  scale: number
  offsetX: number
  offsetY: number
}

export type SafeFrameLayout = {
  frame: SafeFrame
  resize: (viewport: { width: number; height: number }) => SafeFrame
}

type SafeFrameContainerLike = {
  x: number
  y: number
  scale: {
    x: number
    y: number
  }
}

const resolveSafeFrameScale = (viewport: { width: number; height: number }) =>
  Math.max(
    1,
    Math.floor(
      Math.min(
        viewport.width / SAFE_FRAME_WIDTH,
        viewport.height / SAFE_FRAME_HEIGHT,
      ),
    ),
  )

export const createSafeFrameLayout = (
  container: SafeFrameContainerLike,
): SafeFrameLayout => {
  const frame: SafeFrame = {
    width: SAFE_FRAME_WIDTH,
    height: SAFE_FRAME_HEIGHT,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  }

  return {
    frame,
    resize: (viewport) => {
      const scale = resolveSafeFrameScale(viewport)
      const width = SAFE_FRAME_WIDTH * scale
      const height = SAFE_FRAME_HEIGHT * scale
      const offsetX = Math.floor((viewport.width - width) / 2)
      const offsetY = Math.floor((viewport.height - height) / 2)

      frame.scale = scale
      frame.offsetX = offsetX
      frame.offsetY = offsetY

      container.scale.x = scale
      container.scale.y = scale
      container.x = offsetX
      container.y = offsetY

      return { ...frame }
    },
  }
}

export const createPixiApp = async (
  options: { mount?: HTMLElement } = {},
): Promise<PixiAppHandle> => {
  const app = new Application()
  await app.init({
    background: "#000000",
    resizeTo: window,
    preference: "webgl",
  })
  const mount = options.mount ?? document.body
  const safeFrame = new Container()
  const safeFrameLayout = createSafeFrameLayout(safeFrame)
  const resizeSafeFrame = () =>
    safeFrameLayout.resize({
      width: window.innerWidth,
      height: window.innerHeight,
    })
  resizeSafeFrame()
  window.addEventListener("resize", resizeSafeFrame)
  app.stage.addChild(safeFrame)
  mount.appendChild(app.canvas)
  TextureStyle.defaultOptions.scaleMode = SCALE_MODES.NEAREST

  const destroy = () => {
    window.removeEventListener("resize", resizeSafeFrame)
    app.canvas.remove()
    app.destroy?.()
  }

  return { app, safeFrame, safeFrameLayout, destroy }
}

export const loadManagerSpritesheet = async (): Promise<Spritesheet> => {
  const sheetPath = `${base}/assets/spritesheets/manager-sheet.png`
  await Assets.load(sheetPath)
  const texture = Texture.from(sheetPath)
  const spritesheet = new Spritesheet(texture, spritesheetData)
  await spritesheet.parse()
  return spritesheet
}

export const loadFixtureTextures = async (sources: string[]): Promise<void> => {
  await Promise.all([...new Set(sources)].map((source) => Assets.load(source)))
}

const resolvePath = (basePath: string, relativePath: string) => {
  if (
    relativePath.startsWith("http://") ||
    relativePath.startsWith("https://") ||
    relativePath.startsWith("/")
  ) {
    return relativePath
  }
  const base = basePath.replace(/\/+$/, "")
  const combined = `${base}/${relativePath}`
  const parts = combined.split("/")
  const stack: string[] = []
  for (const part of parts) {
    if (part === "" && stack.length === 0) {
      stack.push("")
      continue
    }
    if (part === "" || part === ".") continue
    if (part === "..") {
      if (stack.length > 1 || (stack.length === 1 && stack[0] !== "")) {
        stack.pop()
      }
      continue
    }
    stack.push(part)
  }
  return stack.join("/") || "/"
}

const dirname = (path: string) => {
  const lastSlash = path.lastIndexOf("/")
  if (lastSlash <= 0) return ""
  return path.slice(0, lastSlash)
}

export const createTilesetTextLoader = (registry: Record<string, string>) => {
  const normalizeAssetKey = (key: string) => {
    const assetPathIndex = key.indexOf("/assets/")
    if (assetPathIndex >= 0) return key.slice(assetPathIndex)
    const relativeAssetPathIndex = key.indexOf("assets/")
    if (relativeAssetPathIndex >= 0) {
      return `/${key.slice(relativeAssetPathIndex)}`
    }
    if (key.startsWith("@/assets")) {
      return key.replace(/^@\/assets/, "/assets")
    }
    return key
  }

  const normalizedRegistry = Object.fromEntries(
    Object.entries(registry)
      .map(([key, value]) => [normalizeAssetKey(key), value])
      .filter((entry): entry is [string, string] => entry.length === 2),
  )

  return async (tilesetBasePath: string, tilesetSource: string) =>
    normalizedRegistry[
      normalizeAssetKey(resolvePath(tilesetBasePath, tilesetSource))
    ] ?? null
}

const loadRawTilesetText = createTilesetTextLoader(rawTilesetModules)

export const loadTilesetTextures = async ({
  tilesets,
  tilesetBasePath,
  loadTilesetText = loadRawTilesetText,
}: {
  tilesets: TiledTilesetRef[]
  tilesetBasePath: string
  loadTilesetText?: (
    tilesetBasePath: string,
    tilesetSource: string,
  ) => Promise<string | null>
}): Promise<TilesetTexture[]> => {
  const textures: TilesetTexture[] = []
  for (const tileset of tilesets) {
    if (!tileset.source) continue
    const tsxPath = resolvePath(tilesetBasePath, tileset.source)
    const xml = await loadTilesetText(tilesetBasePath, tileset.source)
    if (!xml) continue
    const imageSource = parseTilesetImageSource(xml)
    if (!imageSource) continue
    const imagePath = resolvePath(dirname(tsxPath), imageSource)
    await Assets.load(imagePath)
    textures.push({
      firstgid: tileset.firstgid,
      texture: Texture.from(imagePath),
    })
  }
  return textures
}

type PixiAnimatedSprite = AnimatedSprite & SpriteLike
type PixiFixtureSprite = Sprite & FixtureSpriteLike

export type PixiRenderStore = RenderStore<PixiAnimatedSprite> & {
  fixtureStore: FixtureRenderStore<PixiFixtureSprite>
  npcStore: NpcRenderStore<PixiAnimatedSprite>
}

export const createPixiRenderStore = (
  app: Application,
  spritesheet: Spritesheet,
  container: Container,
): PixiRenderStore => {
  void app
  container.sortableChildren = true
  const sprites = new Map<number, PixiAnimatedSprite>()
  const fixtureSprites = new Map<string, PixiFixtureSprite>()
  const npcSprites = new Map<string, PixiAnimatedSprite>()
  const getTexture = (frame: string): Texture => {
    const texture = spritesheet.textures[frame]
    if (!texture) {
      throw new Error(`Missing sprite frame: ${frame}`)
    }
    return texture
  }
  const getFixtureTexture = (asset: FixtureAsset): Texture => {
    const texture = Texture.from(asset.source)
    if (!texture) {
      throw new Error(`Missing fixture texture source: ${asset.source}`)
    }
    return new Texture({
      source: texture.source,
      frame: new Rectangle(
        asset.frame.x,
        asset.frame.y,
        asset.frame.width,
        asset.frame.height,
      ),
    })
  }

  return {
    sprites,
    createAnimatedSprite: (frames) => {
      const textures = frames.map(getTexture)
      const sprite = new AnimatedSprite(textures) as PixiAnimatedSprite
      sprite.anchor.set(0.5, 1)
      sprite.animationSpeed = 0.15
      sprite.setFrames = (nextFrames) => {
        sprite.textures = nextFrames.map(getTexture)
      }
      return sprite
    },
    addSprite: (sprite) => {
      container.addChild(sprite)
    },
    fixtureStore: {
      sprites: fixtureSprites,
      createSprite: (asset) => {
        const sprite = new Sprite(getFixtureTexture(asset)) as PixiFixtureSprite
        sprite.anchor.set(0.5, 1)
        sprite.assetKey = getFixtureAssetKey(asset)
        sprite.setAsset = (nextAsset) => {
          sprite.texture = getFixtureTexture(nextAsset)
        }
        return sprite
      },
      addSprite: (sprite) => {
        container.addChild(sprite)
      },
      removeSprite: (sprite) => {
        container.removeChild(sprite)
      },
    },
    npcStore: {
      sprites: npcSprites,
      createAnimatedSprite: (frames) => {
        const textures = frames.map(getTexture)
        const sprite = new AnimatedSprite(textures) as PixiAnimatedSprite
        sprite.anchor.set(0.5, 1)
        sprite.animationSpeed = 0.15
        sprite.setFrames = (nextFrames) => {
          sprite.textures = nextFrames.map(getTexture)
        }
        return sprite
      },
      addSprite: (sprite) => {
        container.addChild(sprite)
      },
      removeSprite: (sprite) => {
        container.removeChild(sprite)
      },
    },
  }
}
