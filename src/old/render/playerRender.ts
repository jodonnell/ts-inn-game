import { Position, Velocity } from "@/src/old/ecs/components"
import type { GameWorld } from "@/src/old/ecs/world"
import {
  getManagerAnimationFrames,
  selectManagerAnimationState,
  type ManagerDirection,
} from "@/src/old/render/managerAnimation"

export type SpriteLike = {
  x: number
  y: number
  zIndex?: number
  tint?: number
  play: () => void
  stop: () => void
  setFrames: (frames: string[]) => void
}

export type RenderStore<TSprite extends SpriteLike = SpriteLike> = {
  sprites: Map<number, TSprite>
  createAnimatedSprite: (frames: string[]) => TSprite
  addSprite: (sprite: TSprite) => void
}

export const createPlayerRenderSystem = <TSprite extends SpriteLike>(
  player: number,
  store: RenderStore<TSprite>,
) => {
  let lastDirection: ManagerDirection = "front"
  let lastAnimationKey: string | null = null

  return (world: GameWorld, _dt: number) => {
    void world
    void _dt

    let sprite = store.sprites.get(player)
    const animationState = selectManagerAnimationState(
      { x: Velocity.x[player], y: Velocity.y[player] },
      lastDirection,
    )
    lastDirection = animationState.direction
    const nextFrames = getManagerAnimationFrames(animationState)
    const nextAnimationKey = `${animationState.action}-${animationState.direction}`

    if (!sprite) {
      sprite = store.createAnimatedSprite(nextFrames)
      store.sprites.set(player, sprite)
      store.addSprite(sprite)
      lastAnimationKey = nextAnimationKey
    } else if (lastAnimationKey !== nextAnimationKey) {
      sprite.setFrames(nextFrames)
      lastAnimationKey = nextAnimationKey
    }

    if (animationState.action === "walk") {
      sprite.play()
    } else {
      sprite.stop()
    }

    sprite.x = Position.x[player]
    sprite.y = Position.y[player]
    sprite.zIndex = Position.y[player]
  }
}
