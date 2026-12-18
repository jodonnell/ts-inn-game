import { findKeyRackSlot, KEY_RACK } from "@/src/old/game/keys"
import { Position } from "@/src/old/ecs/components"
import type { GameWorld } from "@/src/old/ecs/world"
import {
  getActiveFixture,
  getCurrentInteractionPoint,
  getFixtureInteractionPoint,
  isWithinInteractionRange,
} from "@/src/old/game/fixtureInteraction"
import type { RoomState } from "@/src/old/game/roomState"
import { Text } from "pixi.js"
import type { Container } from "pixi.js"

export type PromptLike = {
  x: number
  y: number
  visible: boolean
  text?: string
}

export type PromptStore<TPrompt extends PromptLike = PromptLike> = {
  prompt: TPrompt | null
  createPrompt: () => TPrompt
  addPrompt: (prompt: TPrompt) => void
}

export const createPromptStore = (
  container: Container,
  options: { text?: string; color?: string; fontSize?: number } = {},
): PromptStore<Text> => ({
  prompt: null,
  createPrompt: () => {
    const prompt = new Text({
      text: options.text ?? "Press E",
      style: {
        fill: options.color ?? "#ffffff",
        fontSize: options.fontSize ?? 12,
      },
    })
    prompt.anchor.set(0.5, 1)
    return prompt
  },
  addPrompt: (prompt) => {
    container.addChild(prompt)
  },
})

const ensurePrompt = <TPrompt extends PromptLike>(
  store: PromptStore<TPrompt>,
): TPrompt => {
  if (store.prompt) return store.prompt
  const prompt = store.createPrompt()
  store.prompt = prompt
  store.addPrompt(prompt)
  return prompt
}

export const createInteractionPromptSystem =
  <TPrompt extends PromptLike>(
    player: number,
    store: PromptStore<TPrompt>,
    roomState: RoomState,
  ) =>
  (_world: GameWorld, _dt: number) => {
    void _world
    void _dt
    const prompt = ensurePrompt(store)
    const playerX = Position.x[player]
    const playerY = Position.y[player]
    const slot = roomState.activeFixtureId
      ? null
      : findKeyRackSlot(roomState, playerX, playerY)
    if (
      slot &&
      roomState.rooms.find((room) => room.id === slot.roomId)?.keyHolder ===
        "guest"
    ) {
      prompt.visible = false
      return
    }
    const interaction = slot
      ? getFixtureInteractionPoint(slot)
      : getCurrentInteractionPoint(roomState)
    if (slot) {
      const held = roomState.rooms.find((room) => room.keyHolder === "player")
      prompt.text =
        held && held.id !== slot.roomId
          ? `Return Room ${KEY_RACK.slots.find((item) => item.roomId === held.id)?.label} key first`
          : `E: ${held ? "Return" : "Take"} Room ${slot.label} key`
    } else {
      prompt.text =
        getActiveFixture(roomState)?.type === "leak"
          ? "Hold E: Contain leak"
          : "Press E"
    }
    const offsetY = interaction.offsetY ?? 0

    prompt.x = interaction.x
    prompt.y = interaction.y - offsetY
    prompt.visible = isWithinInteractionRange(playerX, playerY, interaction)
  }
