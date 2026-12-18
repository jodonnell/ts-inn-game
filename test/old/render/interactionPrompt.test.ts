import { describe, expect, it, vi } from "vitest"
import { createGameWorld } from "@/src/old/ecs/world"
import { spawnPlayer } from "@/src/old/ecs/entities/player"
import { Position } from "@/src/old/ecs/components"
import {
  createInteractionPromptSystem,
  createPromptStore,
  type PromptStore,
} from "@/src/old/render/interactionPrompt"
import { createRoomState } from "@/src/old/game/roomState"

const { textConstructor } = vi.hoisted(() => ({
  textConstructor: vi.fn(),
}))

vi.mock("pixi.js", () => {
  class Text {
    text = ""
    anchor = { set: vi.fn() }
    constructor(...args: unknown[]) {
      textConstructor(...args)
      const first = args[0] as { text?: string } | string | undefined
      this.text = typeof first === "string" ? first : (first?.text ?? "")
    }
  }
  return { Text }
})

describe("interaction prompt system", () => {
  it("labels taking and returning keys and explains when another key is already held", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 552, y: 208 })
    const prompt = { x: 0, y: 0, visible: false, text: "Press E" }
    const store: PromptStore = {
      prompt,
      createPrompt: () => prompt,
      addPrompt: () => {},
    }
    const state = createRoomState()
    state.activeMapKey = "hallway"
    const system = createInteractionPromptSystem(player, store, state)
    system(world, 0)
    expect(prompt).toMatchObject({
      visible: true,
      text: "E: Take Room 1 key",
      x: 552,
    })
    state.toggleRoomKey("room-1")
    system(world, 0)
    expect(prompt.text).toBe("E: Return Room 1 key")
    Position.x[player] = 592
    system(world, 0)
    expect(prompt.text).toBe("Return Room 1 key first")
    state.activeMapKey = "room"
    system(world, 0)
    expect(prompt.visible).toBe(false)
    expect(prompt.text).toBe("Press E")
  })

  it("creates prompt text using the new pixi signature", () => {
    const container = { addChild: vi.fn() } as never
    const store = createPromptStore(container, {
      text: "Hello",
      color: "#abc",
      fontSize: 14,
    })

    store.createPrompt()

    expect(textConstructor).toHaveBeenCalledWith({
      text: "Hello",
      style: { fill: "#abc", fontSize: 14 },
    })
  })

  it("shows the prompt near the interaction point and hides it otherwise", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 0, y: 0 })
    const prompt = { x: 0, y: 0, visible: false }
    const store: PromptStore = {
      prompt: null,
      createPrompt: () => prompt,
      addPrompt: () => {},
    }
    const roomState = createRoomState()
    roomState.replaceInteractionPoint({
      x: 10,
      y: 0,
      radius: 5,
      bounds: { x: 10, y: 0, width: 0, height: 0 },
    })

    const system = createInteractionPromptSystem(player, store, roomState)
    system(world, 0)

    expect(store.prompt).toBe(prompt)
    expect(prompt.visible).toBe(false)

    Position.x[player] = 8
    Position.y[player] = 0

    system(world, 0)

    expect(prompt.visible).toBe(true)
    expect(prompt.x).toBe(10)
    expect(prompt.y).toBe(0)

    Position.x[player] = 30
    Position.y[player] = 0

    system(world, 0)

    expect(prompt.visible).toBe(false)
  })

  it("shows the prompt near the interaction bounds", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 90, y: 116 })
    const prompt = { x: 0, y: 0, visible: false }
    const store: PromptStore = {
      prompt: null,
      createPrompt: () => prompt,
      addPrompt: () => {},
    }
    const roomState = createRoomState()
    roomState.replaceInteractionPoint({
      x: 116,
      y: 116,
      radius: 12,
      bounds: { x: 100, y: 100, width: 32, height: 32 },
    })

    const system = createInteractionPromptSystem(player, store, roomState)
    system(world, 0)

    expect(prompt.visible).toBe(true)
  })

  it("anchors the prompt to the active fixture while fixture cleaning is available", () => {
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 116, y: 116 })
    const prompt = { x: 0, y: 0, visible: false }
    const store: PromptStore = {
      prompt: null,
      createPrompt: () => prompt,
      addPrompt: () => {},
    }
    const roomState = createRoomState()
    roomState.replaceInteractionPoint({
      x: 10,
      y: 10,
      radius: 5,
      bounds: { x: 10, y: 10, width: 0, height: 0 },
    })
    roomState.replaceFixtures([
      {
        id: "bed-1",
        type: "bed",
        x: 100,
        y: 100,
        width: 32,
        height: 32,
        durationMs: 4000,
        state: "dirty",
        progressMs: 0,
      },
    ])
    roomState.setActiveFixtureId("bed-1")

    const system = createInteractionPromptSystem(player, store, roomState)
    system(world, 0)

    expect(prompt.visible).toBe(true)
    expect(prompt.x).toBe(116)
    expect(prompt.y).toBe(100)
  })
})

it("does not offer to take a key held by the guest", () => {
  const world = createGameWorld()
  const player = spawnPlayer(world, { x: 552, y: 208 })
  const prompt = { x: 0, y: 0, visible: true, text: "" }
  const state = createRoomState()
  state.activeMapKey = "hallway"
  state.toggleRoomKey("room-1")
  state.handKeyToGuest()
  createInteractionPromptSystem(
    player,
    { prompt, createPrompt: () => prompt, addPrompt: () => {} },
    state,
  )(world, 0)
  expect(prompt.visible).toBe(false)
})

it("offers temporary leak containment as a held interaction", () => {
  const world = createGameWorld()
  const player = spawnPlayer(world, { x: 100, y: 120 })
  const room = createRoomState()
  room.replaceFixtures([
    {
      id: "leak-1",
      type: "leak",
      state: "dirty",
      durationMs: 8000,
      progressMs: 0,
      x: 100,
      y: 100,
      width: 64,
      height: 32,
    },
  ])
  room.setActiveFixtureId("leak-1")
  const prompt = { x: 0, y: 0, visible: false, text: "" }
  createInteractionPromptSystem(
    player,
    { prompt, createPrompt: () => prompt, addPrompt: () => {} },
    room,
  )(world, 0)
  expect(prompt).toMatchObject({ visible: true, text: "Hold E: Contain leak" })
})
