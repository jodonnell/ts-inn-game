import { afterEach, beforeEach, expect, vi } from "vitest"
import { act, screen } from "@testing-library/react"
import { startGame } from "@/src/newGame"
import { todayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { roomAt } from "@/src/sim/world"
import type { WholeState } from "@/src/game/sim/state"
import { createFakeNetwork } from "../shared/net/fakeNetwork"
import "../shared/render/ownArrays"
import { FakeRenderer } from "../shared/render/fakeRenderer"
import { Howl, resetHowler } from "../shared/ui/fakeHowler"

/*
 * The whole game in a page, as players open it, with nothing drawn or heard. Whoever tests it
 * imports this before anything of the game, so that it gets these in place of the real ones.
 */

vi.mock("howler", () => import("../shared/ui/fakeHowler"))

const network = vi.hoisted(() => ({
  now: null as ReturnType<typeof createFakeNetwork> | null,
}))
vi.mock("peerjs", () => ({
  get Peer() {
    return network.now!.library.Peer
  },
}))

/** Whether floors and walls are painted ahead, which takes most of a second. */
const paint = vi.hoisted(() => ({ ahead: 0 }))
vi.mock("@/src/shared/render/patterns", async (original) => ({
  ...(await original<typeof import("@/src/shared/render/patterns")>()),
  paintAhead: () => void (paint.ahead += 1),
}))

/** What the music is told. */
const jukebox = vi.hoisted(() => ({
  followed: [] as (object | null)[],
  isPaused: false,
  volume: 1,
  ended: 0,
}))
vi.mock("@/src/ui/jukebox", () => ({
  createJukebox: () => ({
    follow(playing: object | null) {
      jukebox.isPaused = false
      jukebox.followed.push(playing)
    },
    pause: () => void (jukebox.isPaused = true),
    setVolume: (share: number) => void (jukebox.volume = share),
    dispose: () => void (jukebox.ended += 1),
  }),
}))

/** What the music outside is told. */
const streetMusic = vi.hoisted(() => ({
  /** What is at stake by what it was told last, or null at home. */
  now: null as Readonly<{ much: number }> | null,
  isPaused: false,
  volume: 1,
}))
const nobody = vi.hoisted(() => () => null)
vi.mock("@/src/outside/town/ui/streetMusic", () => ({
  createStreetMusic: nobody,
}))
vi.mock("@/src/outside/town/ui/liveKey", () => ({ createLiveKey: nobody }))
vi.mock("@/src/outside/town/ui/turns", () => ({
  together: nobody,
  inTurns: () => ({
    follow(stakes: typeof streetMusic.now) {
      streetMusic.isPaused = false
      streetMusic.now = stakes
    },
    pause: () => void (streetMusic.isPaused = true),
    setVolume: (share: number) => void (streetMusic.volume = share),
    dispose: () => void (streetMusic.now = null),
  }),
}))

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: (await import("../shared/render/fakeRenderer")).FakeRenderer,
}))

/**
 * Building the inn takes most of a second, so games here share one for each way
 * it is asked for, and leave it whole as they end. That a game disposes of its
 * inn is tested in `render/gameView.test.ts`.
 */
vi.mock("@/src/render/innScene", async (original) => {
  const real = await original<typeof import("@/src/render/innScene")>()
  type Build = typeof real.createInnScene
  const built = new Map<string, ReturnType<Build>>()
  const createInnScene: Build = (...how) => {
    const key = JSON.stringify(how)
    const inn = built.get(key) ?? {
      ...real.createInnScene(...how),
      dispose: () => {},
    }
    built.set(key, inn)
    return inn
  }
  return { ...real, createInnScene }
})
/** One of its own, to compare with what a game draws. */
export const { createInnScene: buildInnScene } = await vi.importActual<
  typeof import("@/src/render/innScene")
>("@/src/render/innScene")

export { network, paint, jukebox, streetMusic }

/** Waits until this passes. It looks far more often than `vi.waitFor` does by itself. */
export const soon = <T>(
  check: () => T | Promise<T>,
  { timeout = 1000 }: Readonly<{ timeout?: number }> = {},
) => vi.waitFor(check, { timeout, interval: 5 })

let stopGame: (() => void) | undefined
export const reload = vi.fn()
export const open = () =>
  act(async () => {
    stopGame = startGame(reload)
  })
export const playButton = () =>
  screen.queryByRole("button", { name: /Play alone|Jugar a solas/ })
/** Opens the page, and presses Play if it is asked for. */
export const start = async () => {
  await open()
  const play = playButton()
  if (play) await act(async () => play.click())
}
export const stop = () =>
  act(async () => {
    stopGame?.()
    stopGame = undefined
  })

/** Has each test begin and end with a clean page. To be called once in a file. */
export const inCleanPage = () => {
  beforeEach(() => {
    // The inn, as the page alone is another game.
    window.history.replaceState(null, "", "/?new")
    // jsdom counts a page as having focus only once something in it does.
    vi.spyOn(document, "hasFocus").mockReturnValue(true)
    // jsdom has no matchMedia.
    window.matchMedia = () => ({ matches: false }) as MediaQueryList
    FakeRenderer.canStart = true
    resetHowler()
    localStorage.clear()
    Object.assign(jukebox, { followed: [], volume: 1, ended: 0 })
    Object.assign(streetMusic, { now: null, isPaused: false, volume: 1 })
  })
  afterEach(async () => {
    await stop()
    document.body.replaceChildren()
    window.history.replaceState(null, "", "/")
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })
}

export const stateNow = () => window.__newGameTestApi?.getState()

export const send = (type: string, code: string) =>
  window.dispatchEvent(new KeyboardEvent(type, { code }))
/** Every sound that started. The rain is heard in every game. */
export const heardBesidesRain = () =>
  Howl.started.filter((name) => name !== "rain")
/** Only the mouse is to come on that day, and soon. */
export const expectMouseOn = (day: number, state: WholeState) => {
  expect(todayOf(state, CONFIG)).toBe(day)
  const [{ id, at }, ...others] = state.troubles.due
  expect([id, ...others]).toEqual(["mouse"])
  expect(at).toBeGreaterThan(timeOf(state, CONFIG))
}
/**
 * Walks from the bed south, down and left on the screen, to the door with the
 * keys, opens it, and walks on through it. The page is to have the test hook, with ?e2e.
 */
export const leaveBedroom = async () => {
  const south = (type: string) => {
    send(type, "ArrowDown")
    send(type, "ArrowLeft")
  }
  south("keydown")
  await soon(() => expect(screen.getByText("E Open the door")).toBeDefined(), {
    timeout: 4000,
  })
  south("keyup")
  send("keydown", "KeyE")
  await soon(() => expect(screen.getByText("E Close the door")).toBeDefined())
  send("keyup", "KeyE")
  south("keydown")
  await soon(
    () => {
      const [{ place }] = stateNow()!.players
      expect(roomAt(innWorld, place)).toBe("lobby")
    },
    {
      timeout: 4000,
    },
  )
  south("keyup")
}
