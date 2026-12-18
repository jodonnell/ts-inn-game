import { describe, expect, it, vi } from "vitest"
import {
  createPixiTileSpriteFactory,
  createPixiMultiTilesetSpriteFactory,
} from "@/src/old/render/tilemap"

const createdTextures: Array<{ source?: unknown; frame?: unknown }> = []

vi.mock("pixi.js", () => {
  class Rectangle {
    x: number
    y: number
    width: number
    height: number
    constructor(x: number, y: number, width: number, height: number) {
      this.x = x
      this.y = y
      this.width = width
      this.height = height
    }
  }
  class Texture {
    source?: unknown
    frame?: Rectangle
    constructor(options?: { source?: unknown; frame?: Rectangle }) {
      this.source = options?.source
      this.frame = options?.frame
      createdTextures.push({ source: this.source, frame: this.frame })
    }
  }
  class Sprite {
    texture: Texture
    constructor(texture: Texture) {
      this.texture = texture
    }
  }
  return { Rectangle, Texture, Sprite }
})

describe("tile sprite factory", () => {
  it("builds textures from the texture source with the expected tile frame", () => {
    createdTextures.length = 0
    const textureSource = { id: "source" }
    const tilesetTexture = { width: 64, source: textureSource } as unknown as {
      width: number
      source: unknown
    }

    const factory = createPixiTileSpriteFactory(tilesetTexture as never, 16, 16)
    factory(5)

    expect(createdTextures).toHaveLength(1)
    const { source, frame } = createdTextures[0]
    expect(source).toBe(textureSource)
    expect(frame).toEqual({ x: 16, y: 16, width: 16, height: 16 })
  })

  it("builds tiles from the matching tileset based on gid", () => {
    createdTextures.length = 0
    const tilesets = [
      { firstgid: 1, texture: { width: 32, source: "set-a" } },
      { firstgid: 5, texture: { width: 32, source: "set-b" } },
    ]

    const factory = createPixiMultiTilesetSpriteFactory(
      tilesets as never,
      16,
      16,
    )
    factory(6)

    expect(createdTextures).toHaveLength(1)
    const { source, frame } = createdTextures[0]
    expect(source).toBe("set-b")
    expect(frame).toEqual({ x: 16, y: 0, width: 16, height: 16 })
  })
})
