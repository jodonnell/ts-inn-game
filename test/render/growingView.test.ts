// @vitest-environment jsdom
import {
  Mesh,
  Scene,
  SkinnedMesh,
  type BufferGeometry,
  type Material,
} from "three"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest"
import type { Frame } from "@/src/render/frame"
import { createGameView } from "@/src/render/gameView"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import {
  DAY_OPENED,
  grownInn,
  grownState,
  innWithWing,
  wing,
} from "../sim/grownInn"
import { FakeRenderer } from "../shared/render/fakeRenderer"
import "../shared/render/ownArrays"
import { still } from "./still"

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: (await import("../shared/render/fakeRenderer")).FakeRenderer,
}))

const at = (state: GameState, place: Place): GameState => ({
  ...state,
  players: [{ id: "ann", place }],
})

describe("the view of a game whose inn grows", () => {
  let frames: FrameRequestCallback[]
  beforeEach(() => {
    frames = []
    FakeRenderer.canStart = true
    FakeRenderer.card = "A real one"
    vi.stubGlobal("requestAnimationFrame", (draw: FrameRequestCallback) =>
      frames.push(draw),
    )
    vi.stubGlobal("cancelAnimationFrame", () => frames.splice(0))
    vi.stubGlobal("matchMedia", () => ({ matches: false }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it("says that it is there while it builds, and as a wing opens", () => {
    const saysSo = vi.fn()
    createInnScene(
      ...([grownInn, CONFIG, {}, undefined, undefined, undefined] as const),
      saysSo,
    )
    const rooms = Object.keys(grownInn.rooms).length
    expect(saysSo.mock.calls.length).toBeGreaterThan(rooms)

    const before = at(innWithWing(DAY_OPENED - 2, null), innWorld.desk)
    let frame: Frame = still(before)
    const done: string[] = []
    vi.spyOn(FakeRenderer.prototype, "render").mockImplementation((scene) => {
      if (scene instanceof Scene) done.push("draw")
    })
    createGameView({
      ...{ world: innWorld, playerId: "ann", container: document.body },
      getFrame: () => frame,
      stillHere: () => done.at(-1) !== "here" && done.push("here"),
    })
    expect(done.splice(0)).toEqual(
      Array.from({ length: 3 }, () => ["here", "draw"]).flat(),
    )
    // A wing that nothing is ready for is built at once.
    const current = at(grownState, innWorld.desk)
    frame = { previous: before, current, alpha: 0 }
    frames.splice(0, 1)[0](0)
    expect(done).toEqual(["here", "draw"])
  })

  it("goes on in the inn with its new wing", () => {
    const before = at(innWithWing(DAY_OPENED, DAY_OPENED), innWorld.desk)
    let frame: Frame = still(before)
    createGameView({
      ...{ world: innWorld, playerId: "ann", container: document.body },
      getFrame: () => frame,
    })
    const [room] = wing.guestRooms
    const inside = grownInn.guestRooms[room].guestDestination
    const next = () => frames.splice(0, 1)[0](0)
    frame = {
      previous: before,
      current: at(grownState, innWorld.desk),
      alpha: 0,
    }
    next()
    frame = still(at(grownState, inside))
    next()
    const { drawings } = FakeRenderer.last
    expect(drawings.at(-1)).toContain("ann")
    expect(document.querySelectorAll("canvas")).toHaveLength(1)
  })

  /**
   * Notes for each picture which shapes and materials in it were in none before, as the
   * graphics card has to take these in.
   */
  const watchNews = () => {
    const known = new Set<object>()
    const pictures: { scene: Scene; news: number }[] = []
    const draw = (scene: Scene) => {
      const before = known.size
      scene.traverseVisible((each) => {
        // These have shapes that all of their kind share.
        if (!(each instanceof Mesh) || each instanceof SkinnedMesh) return
        known.add(each.geometry as BufferGeometry)
        known.add(each.material as Material)
      })
      pictures.push({ scene, news: known.size - before })
    }
    return { known, pictures, draw }
  }
  /** Starts a view of an inn that has a wing on its way. Each picture is asked for. */
  const start = ({ isBought = true } = {}) => {
    const news = watchNews()
    const drawScene = vi
      .spyOn(FakeRenderer.prototype, "render")
      .mockImplementation((scene) => {
        if (scene instanceof Scene) news.draw(scene)
      })
    onTestFinished(() => drawScene.mockRestore())
    const inWait = (opensOn: number | null) =>
      still(at(innWithWing(DAY_OPENED - 2, opensOn), innWorld.desk))
    let frame: Frame = inWait(isBought ? DAY_OPENED : null)
    const view = createGameView({
      ...{ world: innWorld, playerId: "ann", container: document.body },
      getFrame: () => frame,
    })
    onTestFinished(() => view?.dispose())
    const next = () => frames.splice(0, 1)[0](0)
    /** The first pictures of the wing, from the hallway and in a room of it. */
    const open = () => {
      const before = news.pictures.length
      const rooms = [wing.hallway, ...wing.guestRooms]
      const places = rooms.map((room) => {
        const [{ x, y, width, height }] = grownInn.rooms[room].floors
        return {
          x: x + Math.round(width / 2),
          y: y + Math.round(height / 2),
        }
      })
      for (const place of [innWorld.desk, ...places]) {
        frame = still(at(grownState, place))
        next()
      }
      return news.pictures.slice(before)
    }
    const buy = () => {
      frame = inWait(DAY_OPENED)
    }
    return { ...news, next, open, buy }
  }

  it("has nothing for the graphics card to take in as the wing opens, if it was there when the game was loaded", () => {
    const { pictures, open } = start()
    const [{ scene }] = pictures
    for (const picture of open()) {
      expect(picture.scene === scene).toBe(true)
      expect(picture.news).toBe(0)
    }
  })

  it("has all of it again after the card was lost", () => {
    const { known, next, open } = start()
    next()
    known.clear()
    document
      .querySelector("canvas")!
      .dispatchEvent(new Event("webglcontextrestored"))
    for (const { news } of open()) expect(news).toBe(0)
  })

  it("has the card take it in little by little, once it is bought in the middle of the game", () => {
    const { pictures, next, open, buy } = start({ isBought: false })
    next()
    buy()
    const before = pictures.length
    // More than it can need, as it does as much for each as it has time for
    for (let i = 0; i < 2000; i += 1) next()
    const all = pictures.slice(before).map(({ news }) => news)
    const total = all.reduce((sum, news) => sum + news, 0)
    expect(total).toBeGreaterThan(200)
    expect(Math.max(...all) / total).toBeLessThan(0.15)
    for (const { news } of open()) expect(news).toBe(0)
  })
})
