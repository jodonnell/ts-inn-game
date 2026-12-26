// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Frame } from "@/src/render/frame"
import { createGameView } from "@/src/render/gameView"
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
    document.body.replaceChildren()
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
