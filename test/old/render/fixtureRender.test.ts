import { describe, expect, it, vi } from "vitest"
import { createGameWorld } from "@/src/old/ecs/world"
import { createRoomState } from "@/src/old/game/roomState"
import type { FixtureAsset } from "@/src/old/render/fixtureAssets"
import { createFixtureRenderSystem } from "@/src/old/render/fixtureRender"
import bathroomTileset from "@/assets/spritesheets/bathroom_tileset.png"

const messyBedAsset = {
  source: bathroomTileset,
  frame: { x: 0, y: 96, width: 64, height: 64 },
}
const cleanBedAsset = {
  source: bathroomTileset,
  frame: { x: 64, y: 96, width: 64, height: 64 },
}

describe("fixture render system", () => {
  it("creates fixture sprites and swaps assets when fixture state changes", () => {
    const world = createGameWorld()
    const roomState = createRoomState()
    const createdAssets: FixtureAsset[] = []
    const updatedAssets: FixtureAsset[] = []
    const addSprite = vi.fn()
    const sprites = new Map<
      string,
      { x: number; y: number; setAsset: (asset: FixtureAsset) => void }
    >()

    roomState.replaceFixtures([
      {
        id: "bed-1",
        type: "bed",
        x: 160,
        y: 96,
        width: 64,
        height: 32,
        durationMs: 4000,
        state: "dirty",
        progressMs: 0,
      },
    ])

    const system = createFixtureRenderSystem(roomState, {
      sprites,
      createSprite: (asset) => {
        createdAssets.push(asset)
        return {
          x: 0,
          y: 0,
          setAsset: (nextAsset) => {
            updatedAssets.push(nextAsset)
          },
        }
      },
      addSprite,
    })

    system(world, 0)

    expect(createdAssets).toEqual([messyBedAsset])
    expect(addSprite).toHaveBeenCalledTimes(1)
    expect(sprites.get("bed-1")).toEqual(
      expect.objectContaining({ x: 192, y: 128 }),
    )

    roomState.fixtures[0].state = "clean"

    system(world, 0.016)

    expect(createdAssets).toEqual([messyBedAsset])
    expect(updatedAssets).toEqual([cleanBedAsset])
  })

  it("anchors fixture sprites to the bottom center of their Tiled object bounds", () => {
    const world = createGameWorld()
    const roomState = createRoomState()

    roomState.replaceFixtures([
      {
        id: "bed-1",
        type: "bed",
        x: 416,
        y: 224,
        width: 64,
        height: 64,
        durationMs: 4000,
        state: "dirty",
        progressMs: 0,
      },
    ])

    const sprite = {
      x: 0,
      y: 0,
      setAsset: vi.fn(),
    }
    const system = createFixtureRenderSystem(roomState, {
      sprites: new Map(),
      createSprite: vi.fn(() => sprite),
      addSprite: vi.fn(),
    })

    system(world, 0)

    expect(sprite).toEqual(expect.objectContaining({ x: 448, y: 288 }))
  })

  it("does not swap assets again when the fixture state is unchanged", () => {
    const world = createGameWorld()
    const roomState = createRoomState()
    const setAsset = vi.fn()

    roomState.replaceFixtures([
      {
        id: "bed-1",
        type: "bed",
        x: 160,
        y: 96,
        width: 64,
        height: 32,
        durationMs: 4000,
        state: "dirty",
        progressMs: 0,
      },
    ])

    const sprite = {
      x: 0,
      y: 0,
      assetKey: `${bathroomTileset}:0,96,64,64`,
      setAsset,
    }
    const system = createFixtureRenderSystem(roomState, {
      sprites: new Map([["bed-1", sprite]]),
      createSprite: vi.fn(),
      addSprite: vi.fn(),
    })

    system(world, 0)
    system(world, 0.016)

    expect(setAsset).not.toHaveBeenCalled()
  })

  it("removes fixture sprites that are no longer in room state", () => {
    const world = createGameWorld()
    const roomState = createRoomState()
    const bedSprite = { x: 0, y: 0, setAsset: vi.fn() }
    const removeSprite = vi.fn()

    const system = createFixtureRenderSystem(roomState, {
      sprites: new Map([["bed-1", bedSprite]]),
      createSprite: vi.fn(),
      addSprite: vi.fn(),
      removeSprite,
    })

    system(world, 0)

    expect(removeSprite).toHaveBeenCalledWith(bedSprite)
  })
})

it("animates and sounds drips only in the active room, including after containment", () => {
  const world = createGameWorld()
  const room = createRoomState()
  room.replaceFixtures([
    {
      id: "leak-1",
      type: "leak",
      state: "dirty",
      progressMs: 0,
      durationMs: 8000,
      x: 100,
      y: 100,
      width: 64,
      height: 32,
    },
  ])
  const setAsset = vi.fn()
  const sound = { play: vi.fn() }
  const store = {
    sprites: new Map(),
    createSprite: vi.fn(() => ({ x: 0, y: 0, setAsset })),
    addSprite: vi.fn(),
    removeSprite: vi.fn(),
  }
  const step = createFixtureRenderSystem(room, store, sound)
  step(world, 0)
  step(world, 0.4)
  expect(setAsset).toHaveBeenCalledWith(
    expect.objectContaining({ frame: { x: 0, y: 96, width: 64, height: 96 } }),
  )
  step(world, 0.4)
  expect(sound.play).toHaveBeenCalledTimes(1)
  room.fixtures[0].state = "contained"
  step(world, 0.8)
  expect(sound.play).toHaveBeenCalledTimes(2)
  expect(setAsset).toHaveBeenLastCalledWith(
    expect.objectContaining({ frame: { x: 64, y: 0, width: 64, height: 96 } }),
  )
  room.replaceFixtures([])
  step(world, 10)
  expect(sound.play).toHaveBeenCalledTimes(2)
  expect(store.removeSprite).toHaveBeenCalledTimes(1)
})

it("removes cleaned mud from the floor", () => {
  const room = createRoomState()
  room.replaceFixtures([
    {
      id: "mud-1",
      type: "mud",
      x: 0,
      y: 0,
      width: 24,
      height: 12,
      state: "clean",
      durationMs: 2000,
      progressMs: 2000,
    },
  ])
  const sprite = { x: 0, y: 0, setAsset: vi.fn() }
  const store = {
    sprites: new Map([["mud-1", sprite]]),
    createSprite: vi.fn(),
    addSprite: vi.fn(),
    removeSprite: vi.fn(),
  }
  createFixtureRenderSystem(room, store)(createGameWorld(), 0)
  expect(store.removeSprite).toHaveBeenCalledWith(sprite)
  expect(store.sprites.size).toBe(0)
  expect(store.createSprite).not.toHaveBeenCalled()
})
