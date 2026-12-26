// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Scene } from "three"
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
import { FakeRenderer } from "./fakeRenderer"
import "./ownArrays"
import { still } from "./still"

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: (await import("./fakeRenderer")).FakeRenderer,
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
    const inn = createInnScene(
      ...([grownInn, CONFIG, {}, undefined, undefined, undefined] as const),
      saysSo,
    )
    const rooms = Object.keys(grownInn.rooms).length
    expect(saysSo.mock.calls.length).toBeGreaterThan(rooms)

    const before = at(innWithWing(DAY_OPENED, DAY_OPENED), innWorld.desk)
    let frame: Frame = still(before)
    const done: string[] = []
    vi.spyOn(FakeRenderer.prototype, "render").mockImplementation((scene) => {
      if (scene instanceof Scene) done.push("draw")
    })
    createGameView({
      ...{ world: innWorld, playerId: "ann", container: document.body },
      getFrame: () => frame,
      stillHere: () => done.at(-1) !== "here" && done.push("here"),
      createScene() {
        done.push("build")
        return { ...inn, show: () => undefined, dispose() {} }
      },
    })
    const start = ["build", "here", "draw", "here", "draw", "here", "draw"]
    expect(done.splice(0)).toEqual(start)
    const current = at(grownState, innWorld.desk)
    frame = { previous: before, current, alpha: 0 }
    frames.splice(0, 1)[0](0)
    expect(done).toEqual(start)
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
})
