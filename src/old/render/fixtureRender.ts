import type { InteractionSound } from "@/src/old/ecs/systems/interaction"
import type { GameWorld } from "@/src/old/ecs/world"
import type { RoomState } from "@/src/old/game/roomState"
import type { FixtureAsset } from "@/src/old/render/fixtureAssets"
import { getFixtureAsset } from "@/src/old/render/fixtureAssets"
import { getFixtureAssetKey } from "@/src/old/render/fixtureAssets"

export type FixtureSpriteLike = {
  x: number
  y: number
  assetKey?: string
  setAsset: (asset: FixtureAsset) => void
}

export type FixtureRenderStore<
  TSprite extends FixtureSpriteLike = FixtureSpriteLike,
> = {
  sprites: Map<string, TSprite>
  createSprite: (asset: FixtureAsset) => TSprite
  addSprite: (sprite: TSprite) => void
  removeSprite: (sprite: TSprite) => void
}

export const createFixtureRenderSystem = <TSprite extends FixtureSpriteLike>(
  roomState: RoomState,
  store: FixtureRenderStore<TSprite>,
  dripSound?: InteractionSound,
) => {
  let dripSeconds = 0
  return (_world: GameWorld, dt: number) => {
    void _world
    if (roomState.fixtures.some((fixture) => fixture.type === "leak")) {
      dripSeconds += Math.max(0, dt)
      if (dripSeconds >= 0.8) {
        dripSound?.play()
        dripSeconds %= 0.8
      }
    } else {
      dripSeconds = 0
    }

    const visibleFixtures = roomState.fixtures.filter(
      (fixture) => fixture.type !== "mud" || fixture.state !== "clean",
    )
    const fixtureIds = new Set(visibleFixtures.map((fixture) => fixture.id))
    for (const [fixtureId, sprite] of store.sprites) {
      if (fixtureIds.has(fixtureId)) continue
      store.removeSprite(sprite)
      store.sprites.delete(fixtureId)
    }

    for (const fixture of visibleFixtures) {
      let sprite = store.sprites.get(fixture.id)
      const baseAsset = getFixtureAsset(fixture)
      const asset =
        fixture.type === "leak" && dripSeconds >= 0.4
          ? { ...baseAsset, frame: { ...baseAsset.frame, y: 96 } }
          : baseAsset
      const assetKey = getFixtureAssetKey(asset)
      if (!sprite) {
        sprite = store.createSprite(asset)
        sprite.assetKey = assetKey
        store.sprites.set(fixture.id, sprite)
        store.addSprite(sprite)
      } else if (sprite.assetKey !== assetKey) {
        sprite.setAsset(asset)
        sprite.assetKey = assetKey
      }
      sprite.x = fixture.x + fixture.width / 2
      sprite.y = fixture.y + fixture.height
    }
  }
}
