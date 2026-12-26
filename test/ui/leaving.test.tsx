// @vitest-environment jsdom
import "../shared/render/ownArrays"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { act, render, screen } from "@testing-library/react"
import { createGameView } from "@/src/render/gameView"
import { createControls } from "@/src/session/controls"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import { askedAt } from "../sim/heard"
import { BY_GUEST, BY_BED, gameWith } from "./inn"

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: (await import("../shared/render/fakeRenderer")).FakeRenderer,
}))

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }))
})
afterEach(() => {
  vi.unstubAllGlobals()
})

it("takes everything away while the player isn't in the game", async () => {
  let draw = () => {}
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
    draw = callback
    return 1
  })
  vi.stubGlobal("cancelAnimationFrame", () => {})

  const bob = { place: BY_BED }
  const talk = { guest: "soaked-guest", line: "needsRoom", since: 0 } as const
  // The guest has just asked.
  const step = askedAt("needsRoom", 0)
  let state = gameWith({ ann: { place: BY_GUEST, talk }, bob }, { step })
  const pictures = createPictures()
  const view = createGameView({
    world: innWorld,
    playerId: "ann",
    getFrame: () => ({ previous: state, current: state, alpha: 1 }),
    container: document.body,
    onDraw: pictures.show,
  })
  const { container } = render(
    <GameHud
      words={createWords("en")}
      playing={{
        world: innWorld,
        playerId: "ann",
        pictures,
        controls: createControls([]),
      }}
    />,
  )
  const drawNow = (next: GameState) =>
    act(async () => {
      state = next
      draw()
    })
  expect(screen.getByRole("heading", { name: "Guest" })).toBeDefined()

  await drawNow(gameWith({ bob }))
  expect(container.textContent).toBe("")

  // They may come back.
  await drawNow(gameWith({ ann: { place: BY_GUEST }, bob }))
  expect(screen.getByText("E Talk")).toBeDefined()
  expect(screen.queryByRole("heading")).toBeNull()

  await drawNow(gameWith({ bob }))
  expect(container.textContent).toBe("")
  view?.dispose()
})
