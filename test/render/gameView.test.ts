// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Camera } from "three"
import { toScreen } from "@/src/render/camera"
import type { Frame } from "@/src/render/frame"
import {
  createGameView,
  pixelRatioFor,
  type Picture,
} from "@/src/render/gameView"
import { toSpace } from "@/src/render/space"
import { viewFrom } from "@/src/render/view"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { FakeRenderer } from "./fakeRenderer"

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: (await import("./fakeRenderer")).FakeRenderer,
}))

describe("how sharp the picture is", () => {
  it("is as sharp as the screen, up to twice", () => {
    expect(pixelRatioFor({ width: 1440, height: 900 }, 1)).toBe(1)
    expect(pixelRatioFor({ width: 1440, height: 900 }, 2)).toBe(2)
    expect(pixelRatioFor({ width: 390, height: 844 }, 3)).toBe(2)
  })

  it("has no more pixels than a 4K screen", () => {
    const pixels = (width: number, height: number, screen: number) =>
      width * height * pixelRatioFor({ width, height }, screen) ** 2
    expect(pixels(3840, 2160, 1)).toBe(3840 * 2160)
    expect(pixels(2560, 1440, 2)).toBeCloseTo(3840 * 2160)
    expect(pixels(5120, 2880, 1)).toBeCloseTo(3840 * 2160)
  })
})

describe("the view of the game", () => {
  const state = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
  let frame: Frame
  let frames: FrameRequestCallback[]
  let reducedMotion: boolean

  const drawFrame = () => {
    const [draw] = frames.splice(0, 1)
    draw(0)
  }
  const resize = (width: number, height: number, ratio = 1) => {
    Object.assign(window, {
      innerWidth: width,
      innerHeight: height,
      devicePixelRatio: ratio,
    })
  }
  const create = () =>
    createGameView({
      world: innWorld,
      playerId: "ann",
      getFrame: () => frame,
      container: document.body,
    })

  beforeEach(() => {
    frame = { previous: state, current: state, alpha: 0 }
    frames = []
    reducedMotion = false
    FakeRenderer.canStart = true
    vi.stubGlobal("requestAnimationFrame", (draw: FrameRequestCallback) => {
      frames.push(draw)
      return frames.length
    })
    vi.stubGlobal("cancelAnimationFrame", () => frames.splice(0))
    vi.stubGlobal("matchMedia", () => ({
      get matches() {
        return reducedMotion
      },
    }))
    resize(1280, 720)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.replaceChildren()
  })

  it("has everything drawn once, and the game over that at once", () => {
    create()
    const { drawings } = FakeRenderer.last
    expect(drawings).toHaveLength(2)
    expect(drawings[1]).toEqual(expect.arrayContaining(["ann", "key rack"]))
    expect(drawings[1]).not.toContain("spare")
    expect(drawings[0]).toEqual(
      expect.arrayContaining(["spare", "bed-2: unmade", "leak-1: bucket"]),
    )
  })

  it("fills the window, under everything else on the page", () => {
    create()
    const canvas = document.body.querySelector("canvas")
    expect(canvas).toBe(FakeRenderer.last.canvas)
    expect(canvas?.style).toMatchObject({
      position: "fixed",
      width: "100%",
      height: "100%",
      zIndex: "-1",
    })
  })

  it("draws every frame, of the state as it is then", () => {
    create()
    const { drawings } = FakeRenderer.last
    drawFrame()
    expect(drawings.at(-1)).toEqual(expect.arrayContaining(["ann", "bob"]))
    const place = { ...innWorld.playerStart, ...innWorld.desk, map: "room-1" }
    const inside = {
      ...state,
      players: [{ id: "ann", place }, state.players[1]],
    }
    frame = { previous: state, current: inside, alpha: 0.5 }
    drawFrame()
    expect(drawings).toHaveLength(4)
    expect(drawings.at(-1)).toContain("bed-1: made")
    expect(drawings.at(-1)).not.toContain("bob")
  })

  it("has its player where viewFrom puts them, in a window of any size", () => {
    create()
    const { render, setSize, setPixelRatio } = FakeRenderer.last
    for (const [width, height, ratio] of [
      [1280, 720, 1],
      [500, 900, 2],
      [500, 900, 1],
    ]) {
      resize(width, height, ratio)
      drawFrame()
      expect(setSize).toHaveBeenLastCalledWith(width, height, false)
      expect(setPixelRatio).toHaveBeenLastCalledWith(ratio)
      const [, camera] = render.mock.lastCall as [unknown, Camera]
      const place = state.players[0].place
      const { x, y, z } = toSpace(place)
      const seen = toScreen(viewFrom(innWorld, place, { width, height }), {
        x,
        y,
        z,
      })
      const matrix = camera.projectionMatrix
        .clone()
        .multiply(camera.matrixWorldInverse).elements
      const across = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]
      expect(((across + 1) / 2) * width).toBeCloseTo(seen.x, 5)
    }
    // Setting the size clears the picture, and takes time.
    const times = setSize.mock.calls.length
    drawFrame()
    expect(setSize).toHaveBeenCalledTimes(times)
  })

  it("holds water still with reduced motion, from when it is asked for", () => {
    create()
    const inRoom2 = (step: number) => ({
      ...state,
      step,
      players: [
        { id: "ann", place: innWorld.guestRooms["room-2"].guestDestination },
      ],
    })
    const { render } = FakeRenderer.last
    const dropAt = (step: number) => {
      const now = inRoom2(step)
      frame = { previous: now, current: now, alpha: 0 }
      drawFrame()
      return render.mock.lastCall![0].getObjectByName("leak-1: drop")!.position
        .y
    }
    expect(dropAt(3)).not.toBe(dropAt(9))
    reducedMotion = true
    expect(dropAt(3)).toBe(dropAt(9))
  })

  it("takes everything in again after losing the graphics card", () => {
    const view = create()
    const { canvas, drawings } = FakeRenderer.last
    drawFrame()
    const before = drawings.length
    canvas.dispatchEvent(new Event("webglcontextrestored"))
    expect(drawings).toHaveLength(before + 2)
    expect(drawings.at(-2)).toEqual(
      expect.arrayContaining(["spare", "bed-2: unmade"]),
    )
    expect(drawings.at(-1)).toContain("ann")
    expect(drawings.at(-1)).not.toContain("spare")

    view?.dispose()
    canvas.dispatchEvent(new Event("webglcontextrestored"))
    expect(drawings).toHaveLength(before + 2)
  })

  it("draws only the background while its player isn't in the game", () => {
    const without = { ...state, players: [state.players[1]] }
    frame = { previous: without, current: without, alpha: 0 }
    create()
    const { drawings, setSize } = FakeRenderer.last
    expect(drawings.at(-1)).toEqual([])
    expect(setSize).toHaveBeenLastCalledWith(1280, 720, false)
    frame = { previous: without, current: state, alpha: 0 }
    drawFrame()
    expect(drawings.at(-1)).toContain("ann")
  })

  it("tells what it has just drawn, and how, after every drawing", () => {
    const pictures: (Picture | null)[] = []
    const drawnBy: number[] = []
    createGameView({
      world: innWorld,
      playerId: "ann",
      getFrame: () => frame,
      container: document.body,
      onDraw: (picture) => {
        pictures.push(picture)
        drawnBy.push(FakeRenderer.last.drawings.length)
      },
    })
    expect(pictures).toHaveLength(1)
    const start = state.players[0].place
    const walked = {
      ...state,
      players: [
        { id: "ann", place: { ...start, x: start.x + 600 } },
        state.players[1],
      ],
    }
    frame = { previous: state, current: walked, alpha: 0.5 }
    // So narrow that the view follows them
    resize(300, 600)
    drawFrame()
    expect(pictures[1]?.frame).toBe(frame)
    expect(pictures[1]?.view).toEqual(
      viewFrom(
        innWorld,
        { ...start, x: start.x + 300 },
        { width: 300, height: 600 },
      ),
    )
    expect(drawnBy).toEqual([2, 3])

    // There is no place to look from without them.
    const without = { ...state, players: [] }
    frame = { previous: without, current: without, alpha: 0 }
    drawFrame()
    expect(pictures).toHaveLength(3)
    expect(pictures[2]).toBeNull()
  })

  it("stops and frees everything at the end", () => {
    const view = create()
    const { render, dispose, forceContextLoss } = FakeRenderer.last
    drawFrame()
    render.mockClear()

    view?.dispose()

    expect(frames).toEqual([])
    expect(render).not.toHaveBeenCalled()
    expect(document.body.childElementCount).toBe(0)
    expect(dispose).toHaveBeenCalledOnce()
    expect(forceContextLoss).toHaveBeenCalledOnce()
  })

  it("is null when the browser can't draw in 3D, leaving nothing", () => {
    FakeRenderer.canStart = false
    expect(create()).toBeNull()
    expect(document.body.childElementCount).toBe(0)
    expect(frames).toEqual([])
  })
})
