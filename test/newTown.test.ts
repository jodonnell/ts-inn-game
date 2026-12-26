// @vitest-environment jsdom
import { act, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { startGame } from "@/src/newGame"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { DAY } from "@/src/outside/town/sim/hours"
import { FakeRenderer } from "./shared/render/fakeRenderer"
import { atTime } from "./sim/town/days"
import { Howl, resetHowler } from "./shared/ui/fakeHowler"

/* The town as it is played in a window: the inn by day, and the street by night. */

vi.mock("howler", () => import("./shared/ui/fakeHowler"))
vi.mock("peerjs", () => ({ Peer: class {} }))
vi.mock("@/src/ui/music", () => ({
  preloadMusic: async () => {},
  createMusic: () => null,
}))
vi.mock("@/src/ui/morningMood", () => ({
  preloadMorningMood: async () => {},
  createMorningMood: () => null,
}))
vi.mock("@/src/ui/jukebox", () => ({ createJukebox: () => null }))
vi.mock("@/src/shared/render/patterns", async (original) => ({
  ...(await original<typeof import("@/src/shared/render/patterns")>()),
  paintAhead: () => {},
}))
vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: (await import("./shared/render/fakeRenderer")).FakeRenderer,
}))

let stop: (() => void) | undefined
const start = async (address: string) => {
  window.history.replaceState(null, "", address)
  await act(async () => {
    stop = startGame(vi.fn())
  })
  await act(async () =>
    screen.queryByRole("button", { name: "Play alone" })?.click(),
  )
}
const now = () => window.__newGameTestApi!.getState()
/** Before the front door as it gets dark. */
const atDoor = (state: WholeState): WholeState => {
  const evening = atTime(state, DAY.opens)
  const place = innWorld.wayOut!
  return {
    ...evening,
    players: evening.players.map((each) => ({ ...each, place })),
  }
}
const hearts = () => screen.queryByRole("img", { name: /hearts/ })
const plaque = () => document.querySelector(".clock")
/** The canvas that is seen, of the inn or of the street. */
const seen = () =>
  [...document.querySelectorAll("canvas")].filter(
    (each) => !each.closest("[hidden]"),
  )

beforeEach(() => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true)
  window.matchMedia = () => ({ matches: false }) as MediaQueryList
  FakeRenderer.canStart = true
  resetHowler()
  localStorage.clear()
  delete window.__newGameTestTown
})
afterEach(async () => {
  await act(async () => stop?.())
  document.body.replaceChildren()
  window.history.replaceState(null, "", "/")
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

it("begins at the inn on an afternoon, in what is built for players too", async () => {
  vi.stubEnv("MODE", "production")
  await start("/?new&event=town")
  await vi.waitFor(() => expect(plaque()).not.toBeNull())
  expect(hearts()).toBeNull()
})

it("shows the street once one is out there, and the inn again after it, and saves none of it", async () => {
  localStorage.setItem("inn-game/kept", "as it was")
  const before = JSON.stringify(localStorage)
  window.__newGameTestTown = atDoor
  await start("/?new&e2e=1&event=town")
  await vi.waitFor(() => expect(now().yard).toBeDefined())
  // The town is built before it is seen.
  await vi.waitFor(() => expect(hearts()).not.toBeNull(), 15_000)
  expect(plaque()).toBeNull()
  expect(seen()).toHaveLength(1)
  const [street] = seen()

  const keys = (type: string, codes: readonly string[]) => {
    for (const code of codes)
      window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }))
  }
  // South, away from the door, and north again and in by it
  const [away, back] = [
    ["KeyS", "KeyA"],
    ["KeyW", "KeyD"],
  ]
  keys("keydown", away)
  await vi.waitFor(() => expect(now().town!.night!.isAway).toBe(true), 9000)
  keys("keyup", away)
  keys("keydown", back)
  await vi.waitFor(() => expect(now().yard).toBeUndefined(), 9000)
  keys("keyup", back)
  // In bed at once
  await vi.waitFor(() =>
    expect(document.querySelector("[data-is-dark=true]")).not.toBeNull(),
  )
  expect(hearts()).toBeNull()
  expect(seen()).toHaveLength(1)
  expect(seen()[0]).not.toBe(street)
  expect(now().town!.news).toMatchObject({ kind: "home" })
  window.dispatchEvent(new Event("pagehide"))
  expect(JSON.stringify(localStorage)).toBe(before)
}, 40_000)

it("has what was brought home heard as it is counted up", async () => {
  vi.stubEnv("MODE", "test")
  window.__newGameTestTown = (state) => ({
    ...state,
    town: {
      ...state.town!,
      news: { kind: "home", at: state.step, brought: ["tins"] },
    },
  })
  await start("/?new&event=town&e2e")
  Howl.played = []
  await vi.waitFor(
    () =>
      expect(Howl.played.map(({ name }) => name)).toEqual(
        expect.arrayContaining(["clink", "register"]),
      ),
    { timeout: 5000 },
  )
})
