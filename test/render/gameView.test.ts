// @vitest-environment jsdom
import { OVER, SERVED, startOf } from "../ending"
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import {
  WebGLRenderTarget,
  type Camera,
  type Mesh,
  type SkinnedMesh,
} from "three"
import { toScreen } from "@/src/shared/render/camera"
import { JOINTS } from "@/src/shared/render/figures"
import type { Frame } from "@/src/render/frame"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { createGameView, type Picture } from "@/src/render/gameView"
import { pixelRatioFor } from "@/src/shared/render/quality"
import { PLAINEST, QUALITY_STEPS } from "@/src/shared/render/quality"
import { toSpace } from "@/src/shared/render/space"
import { viewFrom } from "@/src/render/view"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { createWords } from "@/src/ui/words"
import { FakeRenderer } from "../shared/render/fakeRenderer"
import "../shared/render/ownArrays"
import { still } from "./still"

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: (await import("../shared/render/fakeRenderer")).FakeRenderer,
}))

vi.mock("@/src/sim/rooms", () => import("../sim/hallwayStart"))

/** Long after any step that a test shows */
const LONG_AFTER = 100 * CONFIG.stepsPerDay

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

  const drawFrame = (now = 0) => {
    const [draw] = frames.splice(0, 1)
    draw(now)
  }
  const resize = (width: number, height: number, ratio = 1) => {
    Object.assign(window, {
      innerWidth: width,
      innerHeight: height,
      devicePixelRatio: ratio,
    })
  }
  let built: InnScene | undefined
  /**
   * The inn as it is built for a view, but once for all that only look at what is drawn. It
   * is as if new, with nobody in it whom a view has shown, and stays whole as a view ends.
   */
  const createScene = (): InnScene => {
    built ??= createInnScene(innWorld)
    const empty = { ...state, step: LONG_AFTER, players: [], guests: [] }
    built.show(still(empty), "nobody")
    return { ...built, dispose() {} }
  }
  afterAll(() => built?.dispose())
  const inItsOwnInn = (quality?: number) =>
    createGameView({
      ...{ world: innWorld, playerId: "ann", quality },
      ...{ getFrame: () => frame, container: document.body },
    })
  const create = (quality?: number) =>
    createGameView({
      ...{ world: innWorld, playerId: "ann", quality, createScene },
      ...{ getFrame: () => frame, container: document.body },
    })

  beforeEach(() => {
    frame = still(state)
    frames = []
    reducedMotion = false
    FakeRenderer.canStart = true
    FakeRenderer.card = "A real one"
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

  it("has everything drawn at its best and its plainest, then the game", () => {
    inItsOwnInn()
    const { drawings } = FakeRenderer.last
    expect(drawings).toHaveLength(3)
    expect(drawings[2]).toEqual(expect.arrayContaining(["ann", "rugs"]))
    // That is in another room.
    expect(drawings[2]).not.toContain("key rack")
    expect(drawings[2]).not.toContain("spare")
    for (const drawing of drawings.slice(0, 2)) {
      expect(drawing).toEqual(
        expect.arrayContaining(["spare", "bed-1: unmade", "tray-1"]),
      )
    }
    expect(drawings[0]).not.toContain("beams")
    expect(drawings[1]).toContain("beams")
    expect(drawings[2]).toContain("beams")
  })

  it("has the names of rooms on their signs", () => {
    const signsWith = (roomNames?: Record<string, string>) => {
      const options = { world: innWorld, playerId: "ann", roomNames }
      const container = document.body
      createGameView({ ...options, getFrame: () => frame, container })
      const [[scene]] = FakeRenderer.last.drawScene.mock.calls
      const rack = scene.getObjectByName("key rack") as Mesh
      return rack.geometry.getAttribute("position").count
    }
    const without = signsWith()
    expect(signsWith({ "room-1": "Master bedroom" })).toBeGreaterThan(without)
  })

  it("has the bell of the desk ring as it is told", () => {
    const heard: number[][] = []
    createGameView({
      ...{ world: innWorld, playerId: "ann", container: document.body },
      getFrame: () => frame,
      isBellRung(last, now) {
        heard.push([last.step, now.step])
        return true
      },
    })
    const [[scene]] = FakeRenderer.last.drawScene.mock.calls
    const bell = scene.getObjectByName("desk bell")!
    const still = bell.rotation.z
    frame = { previous: state, current: { ...state, step: 3 }, alpha: 0.5 }
    drawFrame()
    expect(heard).toEqual([[state.step, 3]])
    expect(bell.rotation.z).not.toBe(still)
  })

  it("asks not to disturb on doors in the player's words", () => {
    const cardWith = (doNotDisturb?: string) => {
      const doorCards = doNotDisturb
        ? { ...createWords("en").doorCards(), doNotDisturb }
        : undefined
      const options = { world: innWorld, playerId: "ann", doorCards }
      const container = document.body
      createGameView({ ...options, getFrame: () => frame, container })
      const [[scene]] = FakeRenderer.last.drawScene.mock.calls
      const card = scene.getObjectByName("do not disturb") as Mesh
      return card.geometry.getAttribute("position").count
    }
    expect(cardWith("No molestar")).not.toBe(cardWith())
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
    const place = innWorld.guestRooms["room-3"].interiorEntrance
    const inside = {
      ...state,
      players: [{ id: "ann", place }, state.players[1]],
    }
    frame = { previous: state, current: inside, alpha: 0.5 }
    drawFrame()
    expect(drawings).toHaveLength(5)
    expect(drawings.at(-1)).toContain("bed-3: made")
    expect(drawings.at(-1)).not.toContain("bob")
  })

  it("is black from the first picture on while the opening scene is", () => {
    const at = (step: number, playFrom: number | null): Frame => {
      const current = { ...state, step, playFrom }
      return still(current)
    }
    frame = at(30, null)
    create()
    const { style } = FakeRenderer.last.canvas
    expect(style.filter).toBe("brightness(0)")
    resize(700, 900)
    drawFrame()
    expect(style.filter).toBe("brightness(0)")
    frame = at(130, null)
    drawFrame()
    expect(style.filter).toBe("brightness(0.5)")
    for (const shown of [at(150, null), at(410, 410)]) {
      frame = shown
      drawFrame()
      expect(style.filter).toBe("")
    }
  })

  it("is black at once as the title of the ending comes", () => {
    const at = (step: number): Frame => {
      const current = { ...state, ...SERVED, step }
      return still(current)
    }
    const black = startOf("black")
    frame = at(black - 1)
    create()
    const { style } = FakeRenderer.last.canvas
    expect(style.filter).toBe("")
    for (const step of [black, OVER - 1]) {
      frame = at(step)
      drawFrame()
      expect(style.filter).toBe("brightness(0)")
    }
    frame = at(OVER)
    drawFrame()
    expect(style.filter).toBe("")
  })

  describe("taking turns with shadows and the glow", () => {
    /** Draws a frame. Tells which of the two it worked out anew. */
    const drawnAnew = () => {
      const { withShadows, setRenderTarget } = FakeRenderer.last
      setRenderTarget.mockClear()
      drawFrame()
      // Only the glow takes more than the scene, its shade, and the canvas.
      const glow = setRenderTarget.mock.calls.length > 5
      return { shadows: withShadows.at(-1), glow }
    }
    const everything = { shadows: true, glow: true }

    it("works out one of them in each frame", () => {
      create()
      const turns = Array.from({ length: 4 }, drawnAnew)
      expect(turns[0].shadows).not.toBe(turns[1].shadows)
      turns.forEach(({ shadows, glow }, i) => {
        expect(glow).toBe(!shadows)
        expect(shadows).toBe(turns[i % 2].shadows)
      })
    })

    it("works out both at once in another room", () => {
      create()
      const place = innWorld.guestRooms["room-3"].interiorEntrance
      const players = [{ id: "ann", place }, state.players[1]]
      for (const wait of [0, 1]) {
        Array.from({ length: wait }, drawnAnew)
        frame = {
          ...frame,
          current: frame.current === state ? { ...state, players } : state,
        }
        expect(drawnAnew()).toEqual(everything)
      }
    })

    it("works out both in every frame while its player walks", () => {
      create()
      drawnAnew()
      const [ann, bob] = state.players
      for (const tiles of [0.1, 0.2, 0.3]) {
        const x = ann.place.x + tiles * CONFIG.unitsPerTile
        const players = [{ ...ann, place: { ...ann.place, x } }, bob]
        const current = { ...state, players }
        frame = still(current)
        expect(drawnAnew()).toEqual(everything)
      }
      const { shadows, glow } = drawnAnew()
      expect(shadows).not.toBe(glow)
    })

    it("works out both at once in another size", () => {
      create()
      for (const width of [900, 800]) {
        drawnAnew()
        resize(width, 700)
        expect(drawnAnew()).toEqual(everything)
      }
    })

    it("works out both at once closer up", () => {
      reducedMotion = true
      let zoom = 1
      createGameView({
        createScene,
        world: innWorld,
        playerId: "ann",
        getFrame: () => frame,
        getZoom: () => zoom,
        container: document.body,
      })
      for (const next of [0.9, 0.8]) {
        drawnAnew()
        zoom = next
        expect(drawnAnew()).toEqual(everything)
      }
    })
  })

  it("has its player where viewFrom puts them, in a window of any size", () => {
    create()
    const { drawScene, setSize, setPixelRatio } = FakeRenderer.last
    for (const [width, height, ratio] of [
      [1280, 720, 1],
      [500, 900, 2],
      [500, 900, 1],
    ]) {
      resize(width, height, ratio)
      drawFrame()
      expect(setSize).toHaveBeenLastCalledWith(width, height, false)
      expect(setPixelRatio).toHaveBeenLastCalledWith(
        Math.min(ratio, QUALITY_STEPS[0].ratio),
      )
      const [, camera] = drawScene.mock.lastCall as [unknown, Camera]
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

  it("glides into the room its player goes into, or cuts with reduced motion", () => {
    const views: Picture["view"][] = []
    createGameView({
      createScene,
      world: innWorld,
      playerId: "ann",
      getFrame: () => frame,
      container: document.body,
      onDraw: (picture) => {
        if (picture) views.push(picture.view)
      },
    })
    const size = { width: 1280, height: 720 }
    const [from, to] = [
      state.players[0].place,
      innWorld.guestRooms["room-3"].interiorEntrance,
    ]
    const [before, after] = [from, to].map((place) =>
      viewFrom(innWorld, place, size),
    )
    const goTo = (place: typeof from) => {
      const players = [{ id: "ann", place }, state.players[1]]
      frame = { ...frame, current: { ...state, players } }
    }
    drawFrame(1000)
    goTo(to)
    drawFrame(1000)
    expect(views.at(-1)!.centre).toEqual(before.centre)
    drawFrame(1250)
    expect(views.at(-1)!.centre).not.toEqual(before.centre)
    expect(views.at(-1)!.centre).not.toEqual(after.centre)
    drawFrame(1500)
    expect(views.at(-1)!.centre).toEqual(after.centre)
    reducedMotion = true
    goTo(from)
    drawFrame(1600)
    expect(views.at(-1)!.centre).toEqual(before.centre)
  })

  it("goes closer up as it is asked to, at once with reduced motion", () => {
    const views: Picture["view"][] = []
    let zoom = 1
    createGameView({
      createScene,
      world: innWorld,
      playerId: "ann",
      getFrame: () => frame,
      getZoom: () => zoom,
      container: document.body,
      onDraw: (picture) => {
        if (picture) views.push(picture.view)
      },
    })
    const wanted = (zoom: number) =>
      viewFrom(
        innWorld,
        state.players[0].place,
        { width: 1280, height: 720 },
        zoom,
      )
    drawFrame(performance.now() + 1000)
    expect(views.at(-1)).toEqual(wanted(1))
    zoom = 2
    drawFrame(performance.now() + 1016)
    const { pixelsPerTile } = views.at(-1)!
    expect(pixelsPerTile).toBeGreaterThan(wanted(1).pixelsPerTile)
    expect(pixelsPerTile).toBeLessThan(wanted(2).pixelsPerTile)
    drawFrame(performance.now() + 3000)
    expect(views.at(-1)).toEqual(wanted(2))
    reducedMotion = true
    zoom = 0.5
    drawFrame(performance.now() + 3016)
    expect(views.at(-1)).toEqual(wanted(0.5))
  })

  it("goes a little closer while its player talks, but not with reduced motion", () => {
    const views: Picture["view"][] = []
    createGameView({
      createScene,
      ...{ world: innWorld, playerId: "ann", container: document.body },
      getFrame: () => frame,
      onDraw: (picture) => {
        if (picture) views.push(picture.view)
      },
    })
    const start = performance.now() + 1000
    const [guest] = state.guests
    const talk = { guest: guest.id, line: "needsRoom", since: 0 } as const
    const [ann, bob] = state.players
    drawFrame(start)
    const usual = views.at(-1)!
    frame = still({ ...state, players: [{ ...ann, talk }, bob] })
    drawFrame(start + 16)
    drawFrame(start + 5000)
    expect(views.at(-1)!.pixelsPerTile).toBeGreaterThan(usual.pixelsPerTile)
    reducedMotion = true
    drawFrame(start + 5016)
    expect(views.at(-1)).toEqual(usual)
  })

  it("holds people still with reduced motion, from when it is asked for", () => {
    create()
    const [bed] = innWorld.rooms["room-1"].fixtures
    const place = { x: bed.x + CONFIG.unitsPerTile, y: bed.y + 8100 }
    const { drawScene } = FakeRenderer.last
    const handsAt = (step: number) => {
      const players = [{ id: "ann", place, workIn: 0 }]
      const now = { ...state, step, players }
      frame = still(now)
      drawFrame()
      const ann = drawScene.mock.lastCall![0].getObjectByName("ann")
      const { bones } = (ann as SkinnedMesh).skeleton
      return bones[JOINTS.indexOf("leftArm")].rotation.toArray()
    }
    const settled = 100
    handsAt(settled)
    expect(handsAt(settled + 3)).not.toEqual(handsAt(settled + 9))
    reducedMotion = true
    handsAt(settled + 10)
    expect(handsAt(settled + 103)).toEqual(handsAt(settled + 109))
  })

  it("takes everything in again after losing the graphics card", () => {
    const view = inItsOwnInn()
    const { canvas, drawings } = FakeRenderer.last
    drawFrame()
    const before = drawings.length
    canvas.dispatchEvent(new Event("webglcontextrestored"))
    expect(drawings).toHaveLength(before + 3)
    expect(drawings.at(-2)).toEqual(
      expect.arrayContaining(["spare", "bed-1: unmade"]),
    )
    expect(drawings.at(-1)).toContain("ann")
    expect(drawings.at(-1)).not.toContain("spare")

    view?.dispose()
    canvas.dispatchEvent(new Event("webglcontextrestored"))
    expect(drawings).toHaveLength(before + 3)
  })

  it("draws only the background while its player isn't in the game", () => {
    const without = { ...state, players: [state.players[1]] }
    frame = still(without)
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
      createScene,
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
    expect(drawnBy).toEqual([3, 4])

    // There is no place to look from without them.
    const without = { ...state, players: [] }
    frame = still(without)
    drawFrame()
    expect(pictures).toHaveLength(3)
    expect(pictures[2]).toBeNull()
  })

  describe("with frames that stay slow", () => {
    /** Draws for so many seconds, a frame each so many milliseconds. */
    const play = (seconds: number, frameMs: number) => {
      for (let now = 1; now < seconds * 1000; now += frameMs) drawFrame(now)
    }
    const sharpness = () =>
      FakeRenderer.last.setPixelRatio.mock.lastCall?.[0] as number

    it("draws fewer pixels, over the same window", () => {
      resize(1440, 900, 2)
      create()
      const before = sharpness()
      expect(before).toBe(QUALITY_STEPS[0].ratio)
      play(12, 30)
      expect(sharpness()).toBeLessThan(before)
      expect(FakeRenderer.last.setSize).toHaveBeenLastCalledWith(
        ...([1440, 900, false] as const),
      )
    })

    it("stays at the quality it is asked for, if it is", () => {
      resize(1440, 900, 2)
      create(1)
      const before = sharpness()
      play(12, 30)
      expect(sharpness()).toBe(before)
      expect(before).toBe(QUALITY_STEPS[1].ratio)
    })
  })

  it("draws at the lowest quality without a graphics card, and prepares no other", () => {
    FakeRenderer.card = "SwiftShader"
    resize(1440, 900, 2)
    create()
    drawFrame()
    const { drawings, setRenderTarget } = FakeRenderer.last
    // Straight onto the canvas
    const targets = setRenderTarget.mock.calls.map(([target]) => target as null)
    expect(targets.every((target) => target === null)).toBe(true)
    expect(drawings).toHaveLength(3)
    expect(drawings.flat()).not.toContain("beams")
    expect(FakeRenderer.last.setPixelRatio).toHaveBeenLastCalledWith(
      QUALITY_STEPS[PLAINEST].ratio,
    )
  })

  it("frees every picture that it drew on the way", () => {
    const freed = new Set<unknown>()
    const free = vi
      .spyOn(WebGLRenderTarget.prototype, "dispose")
      .mockImplementation(function (this: unknown) {
        freed.add(this)
      })
    const view = inItsOwnInn()
    drawFrame()
    const used = new Set(
      FakeRenderer.last.setRenderTarget.mock.calls
        .map(([target]) => target as unknown)
        .filter((target) => target !== null),
    )
    expect(used.size).toBeGreaterThan(3)
    freed.clear()
    view?.dispose()
    free.mockRestore()
    for (const target of used) expect(freed).toContain(target)
  })

  it("stops and frees everything at the end", () => {
    const view = inItsOwnInn()
    const { drawScene, dispose, forceContextLoss } = FakeRenderer.last
    drawFrame()
    const [[scene]] = drawScene.mock.calls
    const furniture = scene.getObjectByName("furniture") as Mesh
    const freed = vi.spyOn(furniture.geometry, "dispose")
    drawScene.mockClear()

    view?.dispose()

    expect(freed).toHaveBeenCalled()
    expect(frames).toEqual([])
    expect(drawScene).not.toHaveBeenCalled()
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
