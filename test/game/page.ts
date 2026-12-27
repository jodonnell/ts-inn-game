import { afterEach, beforeEach, expect, vi } from "vitest"
import { act, screen } from "@testing-library/react"
import { startGame } from "@/src/newGame"
import { todayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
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

/** What the music is told. */
const music = vi.hoisted(() => ({
  preloaded: 0,
  followed: [] as (number | null)[],
  isPaused: false,
  volume: 1,
  ended: 0,
}))
vi.mock("@/src/ui/music", () => ({
  preloadMusic: async () => void (music.preloaded += 1),
  createMusic: () => ({
    follow(frenzy: number | null) {
      music.isPaused = false
      music.followed.push(frenzy)
    },
    pause: () => void (music.isPaused = true),
    setVolume: (share: number) => void (music.volume = share),
    dispose: () => void (music.ended += 1),
  }),
}))

/** Whether floors and walls are painted ahead, which takes most of a second. */
const paint = vi.hoisted(() => ({ ahead: 0 }))
vi.mock("@/src/shared/render/patterns", async (original) => ({
  ...(await original<typeof import("@/src/shared/render/patterns")>()),
  paintAhead: () => void (paint.ahead += 1),
}))

/** The same of the music of the morning after. */
const mood = vi.hoisted(() => ({
  preloaded: 0,
  followed: [] as (object | null)[],
  isPaused: false,
  isHeard: false,
  volume: 1,
  ended: 0,
}))
vi.mock("@/src/ui/morningMood", () => ({
  preloadMorningMood: async () => void (mood.preloaded += 1),
  createMorningMood: () => ({
    follow(leaving: object | null) {
      mood.isPaused = false
      mood.followed.push(leaving)
    },
    isHeardWithin: () => mood.isHeard,
    pause: () => void (mood.isPaused = true),
    setVolume: (share: number) => void (mood.volume = share),
    dispose: () => void (mood.ended += 1),
  }),
}))

/** The same of the music of every later day. */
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

export { network, music, paint, mood, jukebox }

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
    // jsdom counts a page as having focus only once something in it does.
    vi.spyOn(document, "hasFocus").mockReturnValue(true)
    // jsdom has no matchMedia.
    window.matchMedia = () => ({ matches: false }) as MediaQueryList
    FakeRenderer.canStart = true
    resetHowler()
    localStorage.clear()
    for (const each of [music, mood, jukebox])
      Object.assign(each, { preloaded: 0, followed: [], volume: 1, ended: 0 })
    mood.isHeard = false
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
/** Skips the opening scene, as a player does. */
export const skipScene = async () => {
  send("keydown", "KeyE")
  send("keyup", "KeyE")
  await soon(() => expect(document.querySelector(".clock")).not.toBeNull())
}

/**
 * Walks from the bed south, down and left on the screen, to the door with the
 * keys, opens it, and walks on through it.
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
    () =>
      // To the guest, who waits across the desk
      expect(screen.getByText("E Talk")).toBeDefined(),
    { timeout: 4000 },
  )
  south("keyup")
}
