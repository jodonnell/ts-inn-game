import { createRoomState } from "@/src/old/game/roomState"
import { createGameWorld } from "@/src/old/ecs/world"
import { describe, expect, it, vi } from "vitest"
import {
  createCleaningProgressStore,
  createCleaningProgressSystem,
} from "@/src/old/render/cleaningProgress"

const { textConstructor } = vi.hoisted(() => ({
  textConstructor: vi.fn(),
}))

vi.mock("pixi.js", () => {
  class Container {
    children: unknown[] = []
    x = 0
    y = 0
    visible = true
    addChild = vi.fn((child: unknown) => {
      this.children.push(child)
    })
  }
  class Graphics {
    clear = vi.fn()
    roundRect = vi.fn().mockReturnThis()
    fill = vi.fn().mockReturnThis()
  }
  class Text {
    text: string
    x = 0
    y = 0
    anchor = { set: vi.fn() }
    constructor(...args: unknown[]) {
      textConstructor(...args)
      const first = args[0] as { text?: string } | string | undefined
      this.text = typeof first === "string" ? first : (first?.text ?? "")
    }
  }
  return { Container, Graphics, Text }
})

describe("cleaning progress store", () => {
  it("builds a bar container with background, fill, and label", () => {
    const container = { addChild: vi.fn() } as never
    const store = createCleaningProgressStore(container)

    const bar = store.createBar()

    expect(bar.container.children.length).toBe(3)
  })

  it("creates the label text using the pixi object signature", () => {
    const container = { addChild: vi.fn() } as never
    const store = createCleaningProgressStore(container)

    store.createBar()

    expect(textConstructor).toHaveBeenCalledWith({
      text: "Cleaning",
      style: { fill: "#ffffff", fontSize: 10 },
    })
  })

  it("draws the bar centered on the container origin", () => {
    const container = { addChild: vi.fn() } as never
    const store = createCleaningProgressStore(container)

    const bar = store.createBar()
    const [background, fill, label] = bar.container.children as [
      { roundRect: ReturnType<typeof vi.fn> },
      { roundRect: ReturnType<typeof vi.fn> },
      { x: number },
    ]

    expect(background.roundRect).toHaveBeenCalledWith(-24, 0, 48, 6, 3)
    expect(fill.roundRect).toHaveBeenCalledWith(-24, 0, 0, 6, 3)
    expect(label.x).toBe(0)
  })
})

it("labels leak work as containment and hides the bar when finished", () => {
  const store = createCleaningProgressStore({ addChild: vi.fn() } as never)
  const room = createRoomState()
  room.replaceFixtures([
    {
      id: "leak-1",
      type: "leak",
      state: "cleaning",
      durationMs: 8000,
      progressMs: 4000,
      x: 0,
      y: 0,
      width: 64,
      height: 32,
    },
  ])
  room.setActiveFixtureId("leak-1")
  const world = createGameWorld()
  const step = createCleaningProgressSystem(0, room, store)
  step(world, 0)
  expect(store.bar?.container.children[2]).toMatchObject({
    text: "Containing leak",
  })
  expect(store.bar?.progress).toBe(0.5)
  room.fixtures[0].state = "contained"
  step(world, 0)
  expect(store.bar?.visible).toBe(false)
})
