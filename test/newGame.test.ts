// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, screen } from "@testing-library/react"
import type { Mesh, OrthographicCamera, Scene } from "three"
import { startGame } from "@/src/newGame"
import { stepsIn, timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { pageOf } from "@/src/sim/report"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { firstDayOf, needsRainOn } from "@/src/sim/pickEvents"
import { createWords } from "@/src/ui/words"
import { LOCALES } from "@/src/shared/ui/locale"
import { createWindowTransport } from "@/src/shared/net/windows"
import { gameRules } from "@/src/game/session/rules"
import { startSeat, type SeatView } from "@/src/shared/session/seat"
import { writeSave } from "@/src/save/format"
import { isBarOpen } from "@/src/sim/bar"
import { isTruckToCome } from "@/src/sim/garbage"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { asleepAt } from "@/src/sim/morningAfter"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { middleOf } from "@/src/shared/sim/places"
import { PUBLIC_BROKER } from "@/src/shared/net/broker"
import { createToken } from "@/src/shared/net/rooms"
import {
  hostRoom,
  joinRoom,
  type Room,
  type RoomView,
} from "@/src/shared/session/room"
import { createFakeChannels } from "./shared/net/fakeChannel"
import { createFakeNetwork } from "./shared/net/fakeNetwork"
import "./shared/render/ownArrays"
import { FakeRenderer } from "./shared/render/fakeRenderer"
import { Howl, Howler, resetHowler } from "./shared/ui/fakeHowler"
import { SNORES_EVERY } from "@/src/sim/morningPlan"

vi.mock("howler", () => import("./shared/ui/fakeHowler"))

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
  WebGLRenderer: (await import("./shared/render/fakeRenderer")).FakeRenderer,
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
const { createInnScene: buildInnScene } = await vi.importActual<
  typeof import("@/src/render/innScene")
>("@/src/render/innScene")

describe("startGame", () => {
  let stopGame: (() => void) | undefined
  const reload = vi.fn()
  const open = () =>
    act(async () => {
      stopGame = startGame(reload)
    })
  const playButton = () =>
    screen.queryByRole("button", { name: /Play alone|Jugar a solas/ })
  /** Opens the page, and presses Play if it is asked for. */
  const start = async () => {
    await open()
    const play = playButton()
    if (play) await act(async () => play.click())
  }
  const stop = () =>
    act(async () => {
      stopGame?.()
      stopGame = undefined
    })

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

  const stateNow = () => window.__newGameTestApi?.getState()

  const send = (type: string, code: string) =>
    window.dispatchEvent(new KeyboardEvent(type, { code }))
  /** Every sound that started. The rain is heard in every game. */
  const heardBesidesRain = () => Howl.started.filter((name) => name !== "rain")
  /** Only the mouse is to come on that day, and soon. */
  const expectMouseOn = (day: number, state: WholeState) => {
    expect(todayOf(state, CONFIG)).toBe(day)
    const [{ id, at }, ...others] = state.troubles.due
    expect([id, ...others]).toEqual(["mouse"])
    expect(at).toBeGreaterThan(timeOf(state, CONFIG))
  }
  /** Skips the opening scene, as a player does. */
  const skipScene = async () => {
    send("keydown", "KeyE")
    send("keyup", "KeyE")
    await vi.waitFor(() =>
      expect(document.querySelector(".clock")).not.toBeNull(),
    )
  }

  /**
   * Walks from the bed south, down and left on the screen, to the door with the
   * keys, opens it, and walks on through it.
   */
  const leaveBedroom = async () => {
    const south = (type: string) => {
      send(type, "ArrowDown")
      send(type, "ArrowLeft")
    }
    south("keydown")
    await vi.waitFor(
      () => expect(screen.getByText("E Open the door")).toBeDefined(),
      { timeout: 4000 },
    )
    south("keyup")
    send("keydown", "KeyE")
    await vi.waitFor(() =>
      expect(screen.getByText("E Close the door")).toBeDefined(),
    )
    send("keyup", "KeyE")
    south("keydown")
    await vi.waitFor(
      () =>
        // To the guest, who waits across the desk
        expect(screen.getByText("E Talk")).toBeDefined(),
      { timeout: 4000 },
    )
    south("keyup")
  }

  describe("the start screen", () => {
    beforeEach(() => {
      window.history.replaceState(null, "", "/?new&e2e=1")
    })

    it("comes before the game, with nothing running, drawn or heard", async () => {
      await open()
      expect(playButton()).not.toBeNull()
      await new Promise((resolve) => setTimeout(resolve, 60))
      expect(stateNow()).toBeUndefined()
      expect(document.querySelector("canvas")).toBeNull()
      expect(Howl.all).toEqual([])
    })

    it("starts one game, however often it is pressed", async () => {
      await open()
      const play = playButton()!
      await act(async () => {
        play.click()
        play.click()
      })
      expect(playButton()).toBeNull()
      expect(document.querySelectorAll("canvas")).toHaveLength(1)
      // None is loaded twice, as it would be for a second game.
      const files = Howl.all.map(({ options }) => options.src[0])
      expect(files).not.toEqual([])
      expect(files).toEqual([...new Set(files)])
      expect(stateNow()).toMatchObject({ playFrom: null })
    })

    it.each([
      ["a click, as Enter and Space are too", () => playButton()!.click()],
      ["E", () => send("keydown", "KeyE")],
    ])("wakes the sound within the press itself: %s", async (_, press) => {
      await open()
      const resume = vi.spyOn(Howler.ctx!, "resume")
      let wakings = 0
      await act(async () => {
        press()
        wakings = resume.mock.calls.length
      })
      expect(wakings).toBe(1)
    })

    it("starts with E, which doesn't skip the scene too", async () => {
      await open()
      send("keydown", "KeyE")
      await vi.waitFor(() => expect(stateNow()?.step).toBeGreaterThan(3))
      send("keyup", "KeyE")
      const { step } = stateNow()!
      await vi.waitFor(() => expect(stateNow()!.step).toBeGreaterThan(step + 2))
      expect(stateNow()).toMatchObject({ playFrom: null })
      await skipScene()
    })

    it("starts with a gamepad, whose button doesn't skip the scene too", async () => {
      const button = { pressed: false }
      const pad = { axes: [0, 0], buttons: [button] }
      vi.stubGlobal("navigator", { getGamepads: () => [pad] })
      await open()
      button.pressed = true
      await vi.waitFor(() => expect(stateNow()?.step).toBeGreaterThan(3), {
        timeout: 4000,
      })
      expect(stateNow()).toMatchObject({ playFrom: null })
      button.pressed = false
      const { step } = stateNow()!
      await vi.waitFor(() => expect(stateNow()!.step).toBeGreaterThan(step + 1))
      button.pressed = true
      await vi.waitFor(() => expect(stateNow()!.playFrom).not.toBeNull())
    })
  })

  it("says in the menu when this build was made", async () => {
    vi.stubEnv("VITE_BUILT_AT", "2026-12-03T12:00:00.000Z")
    await open()
    expect(screen.getByText(/^Updated .*2026/)).toBeDefined()
  })

  it("skips the scene with a click on what comes up for it", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    await start()
    expect(screen.queryByRole("button")).toBeNull()
    expect(document.querySelector(".clock")).toBeNull()
    await act(async () => send("keydown", "KeyX"))
    fireEvent.click(screen.getByRole("button", { name: "Skip" }))
    await vi.waitFor(() => expect(stateNow()!.playFrom).not.toBeNull())
    await vi.waitFor(() =>
      expect(document.querySelector(".clock")).not.toBeNull(),
    )
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull()
  })

  it("has the floors and walls painted on the first screen already", async () => {
    paint.ahead = 0
    await open()
    expect(playButton()).not.toBeNull()
    expect(paint.ahead).toBe(1)
  })

  describe("the music", () => {
    it("is loaded on the first screen already", async () => {
      await open()
      expect(playButton()).not.toBeNull()
      expect(music.preloaded).toBe(1)
      expect(music.followed).toEqual([])
    })

    it("begins with play, after the opening scene, and ends with the game", async () => {
      window.history.replaceState(null, "", "/?e2e")
      await start()
      await vi.waitFor(() => expect(music.followed).toContain(null))
      expect(music.followed.every((frenzy) => frenzy === null)).toBe(true)
      await skipScene()
      await vi.waitFor(() => expect(music.followed.at(-1)).toBe(0))
      await stop()
      expect(music.ended).toBe(1)
    })

    it("of the morning after is loaded then too, and told of a game from its start to its end", async () => {
      await open()
      expect(mood.preloaded).toBe(1)
      await act(async () => playButton()!.click())
      await skipScene()
      await vi.waitFor(() => expect(mood.followed).toContain(null))
      expect(mood.followed.every((leaving) => leaving === null)).toBe(true)
      await stop()
      expect(mood.ended).toBe(1)
    })

    it("of later days is told of a game from its start to its end, and is silent on the first", async () => {
      await start()
      await skipScene()
      await vi.waitFor(() => expect(jukebox.followed).toContain(null))
      expect(jukebox.followed.every((playing) => playing === null)).toBe(true)
      await stop()
      expect(jukebox.ended).toBe(1)
    })

    it.each([true, false])(
      "of the morning after takes over the snores while it is heard: %s",
      async (isHeard) => {
        window.history.replaceState(null, "", "/?new&e2e=1")
        mood.isHeard = isHeard
        const { stepsPerDay, startMinute } = CONFIG
        const game = createGame(innWorld, { seed: 1, players: ["p1"] })
        const onDesk = asleepAt(innWorld, CONFIG).find(
          ({ on }) => on === "desk",
        )!
        const now = stepsPerDay + stepsIn(6.5 * 60 - startMinute, CONFIG)
        // Right before the next one is due
        const due = SNORES_EVERY * Math.ceil(now / SNORES_EVERY)
        const step = due - 5
        const [player] = game.players
        localStorage.setItem(
          "inn-game/save/alone",
          writeSave({
            ...{ ...game, step, visit: { served: 1 } },
            players: [{ ...player, place: onDesk.place }],
          }),
        )
        await open()
        await act(async () =>
          screen.getByRole("button", { name: /^Continue/ }).click(),
        )
        await vi.waitFor(() => expect(stateNow()!.step).toBeGreaterThan(due))
        expect(mood.followed.at(-1)).toMatchObject({ left: expect.any(Number) })
        expect(Howl.started.includes("snore")).toBe(!isHeard)
      },
    )
  })

  describe("the menu over the game", () => {
    beforeEach(() => {
      window.history.replaceState(null, "", "/?new&e2e=1")
    })
    const escape = () =>
      act(async () => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
      })
    const wait = (ms: number) =>
      act(() => new Promise((resolve) => setTimeout(resolve, ms)))

    it("pauses a game alone, and goes on where it was", async () => {
      await start()
      await skipScene()
      await escape()
      const before = stateNow()!
      send("keydown", "ArrowUp")
      await wait(200)
      expect(stateNow()).toBe(before)
      // Walking on would surprise whoever only closes it.
      await escape()
      await vi.waitFor(() =>
        expect(stateNow()!.step).toBeGreaterThan(before.step + 2),
      )
      expect(stateNow()!.players).toEqual(before.players)
      send("keyup", "ArrowUp")
      send("keydown", "ArrowUp")
      await vi.waitFor(() =>
        expect(stateNow()!.players).not.toEqual(before.players),
      )
    })

    it("stops the rain of a game alone, which goes on with it", async () => {
      await start()
      const isRaining = () => Howl.of("rain").playing()
      await vi.waitFor(() => expect(isRaining()).toBe(true))
      await skipScene()
      expect(isRaining()).toBe(true)
      await escape()
      await vi.waitFor(() => expect(isRaining()).toBe(false), { timeout: 3000 })
      await escape()
      await vi.waitFor(() => expect(isRaining()).toBe(true))
    })

    it("stops the music of a game alone, and is where it is turned down or off, for good", async () => {
      await start()
      await skipScene()
      await escape()
      expect(music.isPaused).toBe(true)
      expect(mood.isPaused).toBe(true)
      expect(jukebox.isPaused).toBe(true)
      const press = (name: string) =>
        act(async () => screen.getByRole("button", { name }).click())
      expect(music.volume).toBe(1)
      await press("Music: on")
      expect(music.volume).toBeGreaterThan(0)
      expect(music.volume).toBeLessThan(1)
      expect(mood.volume).toBe(music.volume)
      expect(jukebox.volume).toBe(music.volume)
      await press("Music: quiet")
      expect([music.volume, mood.volume]).toEqual([0, 0])
      await stop()
      music.volume = mood.volume = 1
      await open()
      await act(async () =>
        screen.getByRole("button", { name: /^Continue/ }).click(),
      )
      expect([music.volume, mood.volume]).toEqual([0, 0])
      await skipScene()
      await escape()
      await press("Music: off")
      expect(music.volume).toBe(1)
    })

    it("leaves one loop of rain, after another game is started too", async () => {
      await start()
      await vi.waitFor(() => expect(Howl.started).toContain("rain"))
      await skipScene()
      await escape()
      await act(async () =>
        screen.getByRole("button", { name: "Leave the game" }).click(),
      )
      const raining = () =>
        Howl.all.filter(
          (howl) => howl.options.src[0].includes("rain") && howl.playing(),
        )
      expect(raining()).toEqual([])
      await act(async () =>
        screen.getByRole("button", { name: /^Continue/ }).click(),
      )
      await vi.waitFor(() => expect(raining()).toHaveLength(1))
    })

    it("leads back to the first screen, where nothing of the game runs", async () => {
      await open()
      // A game that runs listens for the page being hidden.
      const listeners = new Set<unknown>()
      const isIt = (type: string) => type === "visibilitychange"
      const { addEventListener: add, removeEventListener: remove } = document
      vi.spyOn(document, "addEventListener").mockImplementation(
        (type: string, listener: EventListenerOrEventListenerObject) => {
          if (isIt(type)) listeners.add(listener)
          add.call(document, type, listener)
        },
      )
      vi.spyOn(document, "removeEventListener").mockImplementation(
        (type: string, listener: EventListenerOrEventListenerObject) => {
          if (isIt(type)) listeners.delete(listener)
          remove.call(document, type, listener)
        },
      )
      await act(async () => playButton()!.click())
      await skipScene()
      expect(listeners.size).toBeGreaterThan(0)
      await escape()
      await act(async () =>
        screen.getByRole("button", { name: "Leave the game" }).click(),
      )
      // It was saved, so to go on with it comes first.
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /^Continue/ }),
      )
      expect(document.querySelector("canvas")).toBeNull()
      expect(stateNow()).toBeUndefined()
      expect(Howl.all.every(({ isUnloaded }) => isUnloaded)).toBe(true)
      expect(listeners.size).toBe(0)

      // And into another game, with the keys
      await act(async () => playButton()!.click())
      await act(async () =>
        screen.getByRole("button", { name: "Start on Friday" }).click(),
      )
      expect(stateNow()).toMatchObject({ playFrom: null })
      await skipScene()
    })

    it("says that a game alone is saved, where the browser lets it", async () => {
      await start()
      await skipScene()
      await escape()
      expect(screen.getByText(/It's saved/)).toBeDefined()
      await stop()

      localStorage.clear()
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("No", "QuotaExceededError")
      })
      await start()
      await skipScene()
      await escape()
      expect(screen.getByText(/It can't be saved/)).toBeDefined()
    })
  })

  it("goes on with a saved game, with nothing of before heard or said", async () => {
    // Where they can pick up the towels
    const towels = innWorld.rooms["room-5"].litter.find(
      ({ kind }) => kind === "towels",
    )!
    const place = middleOf(towels)
    const begun = createGame(innWorld, { seed: 1, players: ["p1"] })
    const saved: WholeState = {
      ...begun,
      players: [{ id: "p1", place }],
      // Some time after the scene, between two strikes of lightning
      ...{ step: 2000, playFrom: 390 },
      fixtures: { ...begun.fixtures, "bed-5": { done: true, work: 0 } },
      keys: { ...begun.keys, "room-5": { kind: "player", id: "p1" } },
    }
    localStorage.setItem("inn-game/save/alone", writeSave(saved))
    window.history.replaceState(null, "", "/?new&e2e=1")
    await open()
    const resume = vi.spyOn(Howler.ctx!, "resume")
    await act(async () => {
      screen.getByRole("button", { name: /^Continue/ }).click()
      expect(resume).toHaveBeenCalledOnce()
    })
    // It may have gone on for some steps already.
    const now = stateNow()!
    let expected = saved
    while (expected.step < now.step) expected = tick(innWorld, expected, {})
    expect(now).toEqual(expected)
    await vi.waitFor(() => expect(screen.getByRole("time")).toBeDefined())
    expect(document.querySelector("canvas")!.style.filter).toBe("")
    await act(async () => send("keydown", "KeyE"))
    await vi.waitFor(() => expect(heardBesidesRain()).toEqual(["rustle"]), {
      timeout: 3000,
    })
    expect(screen.queryByRole("progressbar")).toBeNull()
    const said = [...document.querySelectorAll("[aria-live]:not(.hint)")]
    expect(said.map(({ textContent }) => textContent).join("")).toBe("")
  })

  it("adds the React UI to the page, keeping what is there", async () => {
    document.body.innerHTML = "<p>Already here</p>"

    await start()
    await skipScene()

    expect(screen.getByText(/^Friday, Spring 13/)).toBeDefined()
    expect(document.querySelector(".hint")).not.toBeNull()
    expect(screen.getByText("Already here")).toBeDefined()
  })

  it.each([
    ["/?new&locale=es", "en-US", "Viernes, 13 de primavera"],
    ["/?new", "es-MX", "Viernes, 13 de primavera"],
    ["/?new&locale=en", "es-MX", "Friday, Spring 13"],
    ["/?new", "fr-FR", "Friday, Spring 13"],
  ])("speaks the language asked for: %s in %s", async (url, browser, date) => {
    window.history.replaceState(null, "", url)
    vi.spyOn(navigator, "language", "get").mockReturnValue(browser)
    await start()
    await skipScene()
    const clock = screen.getByText(new RegExp(`^${date}`))
    const language = date.startsWith("Friday") ? "en" : "es"
    expect(clock.closest("[lang]")?.getAttribute("lang")).toBe(language)
  })

  it("shows over the game what changes in it", async () => {
    await start()
    expect(screen.queryByText(/^E /)).toBeNull()
    await skipScene()
    await leaveBedroom()
  })

  it("lets a guest be heard as their words type out", async () => {
    await start()
    await skipScene()
    await leaveBedroom()
    expect(Howl.started).not.toContain("voice")
    send("keydown", "KeyE")
    send("keyup", "KeyE")
    await vi.waitFor(() => expect(Howl.started).toContain("voice"), {
      timeout: 3000,
    })
  })

  it("runs a game with one player, who walks with the keys", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    await start()
    await skipScene()
    const before = stateNow()?.players ?? []
    expect(before).toHaveLength(1)

    window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp" }))
    await vi.waitFor(() => {
      const [{ place }] = stateNow()?.players ?? []
      expect(place.x).toBeLessThan(before[0].place.x)
      expect(place.y).toBeLessThan(before[0].place.y)
    })
  })

  it("runs with the mouse button held while walking", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    await start()
    await skipScene()
    send("keydown", "ArrowUp")
    document.body.dispatchEvent(
      new MouseEvent("mousedown", { button: 0, bubbles: true }),
    )
    // Only running tires.
    await vi.waitFor(
      () => expect(stateNow()?.players[0].tired).toBeGreaterThan(0),
      // Long, for a computer that is busy with other tests.
      { timeout: 10_000 },
    )
  })

  it("starts with the opening scene, where the keys do nothing but skip it", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    await start()
    const before = stateNow()!
    expect(before.playFrom).toBeNull()
    send("keydown", "ArrowUp")
    await vi.waitFor(() => expect(stateNow()!.step).toBeGreaterThan(5))
    expect(stateNow()).toMatchObject({ playFrom: null })
    expect(stateNow()!.players).toEqual(before.players)
    expect(Howl.of("bell").playing()).toBe(true)

    await skipScene()
    await vi.waitFor(() => expect(Howl.of("bell").playing()).toBe(false))
  })

  it("draws the player's room as the game goes on", async () => {
    await start()
    expect(document.querySelectorAll("canvas")).toHaveLength(1)
    const { drawings } = FakeRenderer.last
    await vi.waitFor(() =>
      expect(drawings.at(-1)).toEqual(
        expect.arrayContaining(["p1", "furniture"]),
      ),
    )
    expect(drawings.at(-1)).not.toContain("soaked-guest")
    await skipScene()
    await leaveBedroom()
    await vi.waitFor(() =>
      expect(drawings.at(-1)).toEqual(
        expect.arrayContaining(["p1", "soaked-guest", "key rack"]),
      ),
    )
  })

  it("shows the inn closer up with the mouse wheel", async () => {
    await start()
    /** How much of the inn is seen from top to bottom. */
    const shown = () => {
      const { lastCall } = FakeRenderer.last.drawScene.mock
      const { top, bottom } = lastCall![1] as OrthographicCamera
      return top - bottom
    }
    const before = shown()
    window.dispatchEvent(new WheelEvent("wheel", { deltaY: -100 }))
    await vi.waitFor(() => expect(shown()).toBeLessThan(before))
  })

  it.each(LOCALES)("names no room on its key or door in %s", async (locale) => {
    window.history.replaceState(null, "", `/?new&e2e=1&locale=${locale}`)
    await start()
    const placesOn = (scene: Scene) =>
      (scene.getObjectByName("key rack") as Mesh).geometry.getAttribute(
        "position",
      ).array
    const [[scene]] = FakeRenderer.last.drawScene.mock.calls
    const wanted = buildInnScene(innWorld, CONFIG, {})
    expect(placesOn(scene)).toEqual(placesOn(wanted.scene))
    wanted.dispose()
  })

  it.each(LOCALES)("has the cards on doors in %s", async (locale) => {
    window.history.replaceState(null, "", `/?new&e2e=1&locale=${locale}`)
    await start()
    const placesOn = (scene: Scene) =>
      ["do not disturb", "make up room"].map(
        (name) =>
          (scene.getObjectByName(name) as Mesh).geometry.getAttribute(
            "position",
          ).array,
      )
    const [[scene]] = FakeRenderer.last.drawScene.mock.calls
    const words = createWords(locale).doorCards()
    const wanted = buildInnScene(innWorld, CONFIG, {}, words)
    expect(placesOn(scene)).toEqual(placesOn(wanted.scene))
    wanted.dispose()
  })

  it("shows every pose instead of a game, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&poses")
    await start()
    await vi.waitFor(() =>
      expect(FakeRenderer.last.drawings.at(-1)).toContain("guest: talk"),
    )
    expect(stateNow()).toBeUndefined()
    expect(screen.queryByText(/^Friday, Spring 13/)).toBeNull()
    await stop()
    expect(document.querySelector("canvas")).toBeNull()
  })

  it("begins shortly before an event of a later day, if asked to", async () => {
    const address = "/?new&e2e=1&event=mouse&day=3"
    window.history.replaceState(null, "", address)
    await start()
    expectMouseOn(3, stateNow()!)
    expect(stateNow()!.players).toHaveLength(1)
  })

  it.each(["nope&day=3", "mouse&day=0", "mouse&day=soon"])(
    "still begins if what is asked for makes no sense: %s",
    async (asked) => {
      const warn = vi.spyOn(console, "warn").mockReturnValue()
      window.history.replaceState(null, "", `/?new&e2e=1&event=${asked}`)
      await start()
      expect(stateNow()).toBeDefined()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("mouse"))
      warn.mockRestore()
    },
  )

  it("begins on the evening before the second day, if asked for that day", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&day=1")
    await start()
    expect(todayOf(stateNow()!, CONFIG)).toBe(0)
    expect(stateNow()!.players.map(pageOf)).toEqual(["report"])
  })

  it("says so if a game can't begin on the day asked for", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue()
    window.history.replaceState(null, "", "/?new&e2e=1&day=4")
    await start()
    expect(stateNow()!.payments).toEqual([])
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("day 4"))
    warn.mockRestore()
  })

  it("begins on a day with rain, for what only comes in that", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue()
    const first = firstDayOf(LATER_EVENTS, "roof-leaks", CONFIG)
    const dry = first + 1
    expect(needsRainOn(LATER_EVENTS, "roof-leaks", dry, CONFIG)).toBe(true)
    const address = `/?new&e2e=1&event=roof-leaks&day=${dry}`
    window.history.replaceState(null, "", address)
    await start()
    expect(stateNow()!.troubles).toMatchObject({
      ...{ day: first, due: [{ id: "roof-leaks" }] },
    })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("roof-leaks"))
    warn.mockRestore()
  })

  it("begins as ever in what is built for players, whatever is asked", async () => {
    vi.stubEnv("MODE", "production")
    window.history.replaceState(null, "", "/?new&event=mouse")
    await start()
    await vi.waitFor(() =>
      expect(document.querySelector("canvas")).not.toBeNull(),
    )
    await skipScene()
    expect(screen.getByText(/^Friday, Spring 13/)).toBeDefined()
  })

  it.each([
    ["fake-plumber", false],
    ["real-plumber", true],
  ])(
    "begins as a plumber comes in, if asked for a %s",
    async (event, isReal) => {
      window.history.replaceState(null, "", `/?new&e2e=1&event=${event}`)
      await start()
      const him = stateNow()!.guests.find(({ plumber }) => plumber)
      expect(him?.plumber?.isReal).toBe(isReal)
      await stop()
    },
  )

  it("begins before the garbage truck comes, if asked to", async () => {
    const address = "/?new&e2e=1&event=garbage"
    window.history.replaceState(null, "", address)
    await start()
    expect(isTruckToCome(stateNow()!, CONFIG)).toBe(true)
    expect(stateNow()!.players).toHaveLength(1)
  })

  it("begins in a kitchen that makes everything, if asked for its menu", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=menu")
    await start()
    expect(stateNow()!.kitchen!.menu).toHaveProperty("soup")
  })

  it("begins as the bar opens, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=bar")
    await start()
    expect(isBarOpen(stateNow()!, CONFIG)).toBe(true)
    expect(stateNow()!.players).toHaveLength(1)
  })

  it("begins in the yard, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=yard")
    await start()
    const own = () => Object.values(stateNow()!.yard!.fighters)[0]
    expect(Object.keys(stateNow()!.yard!.fighters)).toHaveLength(1)
    // The hearts, and not the plaque of the inn
    expect(screen.getByRole("img", { name: /6 of 6/ })).toBeDefined()
    fireEvent.mouseDown(document.body, { button: 0 })
    await vi.waitFor(() => expect(own().fired).toBeGreaterThan(0))
    fireEvent.mouseUp(document.body, { button: 0 })
  })

  it("begins in the yard in what is built for players too, for them to try it", async () => {
    vi.stubEnv("MODE", "production")
    window.history.replaceState(null, "", "/?new&event=yard")
    await start()
    expect(screen.getByRole("img", { name: /6 of 6/ })).toBeDefined()
  })

  it("begins as the chef comes in, if asked to", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1&event=chef")
    await start()
    expect(stateNow()!.chef?.here).toBeDefined()
  })

  it.each([
    "not-speaking",
    "tour-bus",
    "nap-convention",
    "surprise-party",
    "wedding",
  ])("begins shortly before %s too", async (event) => {
    const address = `/?new&e2e=1&event=${event}`
    window.history.replaceState(null, "", address)
    await start()
    expect(stateNow()!.troubles.due).toMatchObject([{ id: event }])
  })

  it("begins shortly before a beat of a story, by what was done before", async () => {
    const address = "/?new&e2e=1&event=affair-3-lied"
    window.history.replaceState(null, "", address)
    await start()
    const { stories, troubles } = stateNow()!
    expect(troubles.due).toMatchObject([{ id: "affair-3" }])
    const [, phoned] = stories!.beats
    expect(phoned).toMatchObject({ beat: "affair-2", did: ["lied"] })
  })

  it("says so and runs no game when the browser can't draw it", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    FakeRenderer.canStart = false
    await start()
    expect(screen.getByRole("alert")).toBeDefined()
    // Alone, the menu leads nowhere else.
    expect(screen.queryByRole("button")).toBeNull()
    expect(document.querySelector("canvas")).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(stateNow()?.step).toBe(0)
    expect(Howl.all).toEqual([])

    await stop()
    expect(document.body.childElementCount).toBe(0)
  })

  it("rings the bell once as the game starts, and unloads it at the end", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    await start()
    await vi.waitFor(() => expect(stateNow()?.step).toBeGreaterThan(4))
    expect(heardBesidesRain()).toEqual(["bell"])

    await stop()
    expect(Howl.all.every(({ isUnloaded }) => isUnloaded)).toBe(true)
  })

  it("walks with a gamepad too", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    const pad = { axes: [1, 0], buttons: [] }
    let pads: object[] = []
    vi.stubGlobal("navigator", { getGamepads: () => pads })
    await start()
    await skipScene()
    const before = stateNow()?.players ?? []

    pads = [pad]
    await vi.waitFor(() =>
      expect(stateNow()?.players[0].place.x).toBeGreaterThan(before[0].place.x),
    )
    await stop()
    vi.unstubAllGlobals()
  })

  it("has the test hook only with ?e2e, and never in a real build", async () => {
    await start()
    expect(window.__newGameTestApi).toBeUndefined()
    await stop()

    window.history.replaceState(null, "", "/?new&e2e=1")
    vi.stubEnv("MODE", "production")
    await start()
    expect(window.__newGameTestApi).toBeUndefined()
  })

  it("leaves nothing behind when the game ends", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    type Listener = EventListenerOrEventListenerObject
    /** Every listener there is, and what it listens to. */
    const open: { name: string; listener: Listener }[] = []
    const trackListeners = (name: string, target: Window | Document) => {
      const add = target.addEventListener.bind(target)
      const remove = target.removeEventListener.bind(target)
      vi.spyOn(target, "addEventListener").mockImplementation(
        (type: string, listener: Listener) => {
          open.push({ name: `${name} ${type}`, listener })
          add(type, listener)
        },
      )
      vi.spyOn(target, "removeEventListener").mockImplementation(
        (type: string, listener: Listener) => {
          const index = open.findIndex(
            (each) =>
              each.name === `${name} ${type}` && each.listener === listener,
          )
          if (index >= 0) open.splice(index, 1)
          remove(type, listener)
        },
      )
    }
    // React listens to the document for as long as the page lives.
    await start()
    await stop()
    trackListeners("window", window)
    trackListeners("document", document)
    const requestFrame = vi.spyOn(window, "requestAnimationFrame")

    await start()
    expect(open.map(({ name }) => name)).toEqual(
      expect.arrayContaining(["window keydown", "document visibilitychange"]),
    )
    expect(requestFrame).toHaveBeenCalled()
    await stop()

    expect(open).toEqual([])
    expect(document.body.childElementCount).toBe(0)
    expect(window.__newGameTestApi).toBeUndefined()
    requestFrame.mockClear()
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(requestFrame).not.toHaveBeenCalled()
  })

  describe("with a seat", () => {
    let channels: ReturnType<typeof createFakeChannels>
    let stopOther: (() => void) | undefined
    // Called with `new`, so not an arrow function
    const openChannel = function () {
      return channels.openChannel()
    }
    const deliver = () =>
      act(async () => {
        // By then a window has its seat, and has opened its channel.
        await new Promise((resolve) => setTimeout(resolve))
        channels.deliver()
      })
    beforeEach(() => {
      channels = createFakeChannels()
      vi.stubGlobal("BroadcastChannel", openChannel)
    })
    afterEach(() => {
      stopOther?.()
      stopOther = undefined
      vi.unstubAllGlobals()
    })

    /** The other window, which runs its game and keeps pressing E. */
    const openOther = async (seat: 1 | 2) => {
      let view: SeatView | undefined
      const stop = startSeat({
        rules: gameRules,
        seat,
        seed: () => 1,
        scene: true,
        controls: {
          ...{ update() {}, release() {} },
          takeInput: () => ({ ...NO_INPUT, interactPressed: true }),
        },
        claim: async () => () => {},
        openTransport: () => createWindowTransport(openChannel),
        onChange(next) {
          if (next.game !== view?.game) view?.game?.stop()
          if (next.game && next.game !== view?.game) next.game.start()
          view = next
        },
      })
      stopOther = () => {
        view?.game?.stop()
        stop()
      }
      await deliver()
      return () => view
    }

    it.each([1, 2] as const)(
      "waits for the other player in seat %i, and then plays with them",
      async (seat) => {
        window.history.replaceState(null, "", `/?new&e2e=1&seat=${seat}`)
        await start()
        const other = seat === 1 ? 2 : 1
        expect(screen.getByRole("status").textContent).toContain(
          `seat=${other} `,
        )
        expect(document.querySelector("canvas")).toBeNull()
        expect(stateNow()).toBeUndefined()
        // Once they are there, the bell rings within a moment.
        expect(heardBesidesRain()).toEqual([])

        await openOther(other)
        expect(screen.queryByRole("status")).toBeNull()
        expect(document.querySelectorAll("canvas")).toHaveLength(1)
        expect(stateNow()?.players.map(({ id }) => id)).toEqual(["p1", "p2"])
        const before = stateNow()!
        expect(before.playFrom).toBeNull()
        await vi.waitFor(() => {
          channels.deliver()
          expect(heardBesidesRain()).toEqual(["bell"])
        })

        // The other has asked to skip the scene, and waits for this one.
        send("keydown", "KeyE")
        await vi.waitFor(() => {
          channels.deliver()
          expect(stateNow()!.playFrom).not.toBeNull()
        })
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp" }))
        await vi.waitFor(() => {
          channels.deliver()
          const walked = stateNow()!.players.map(
            ({ place }, index) => place.x < before.players[index].place.x,
          )
          expect(walked).toEqual([seat === 1, seat === 2])
        })
        expect(heardBesidesRain()).toEqual(["bell"])
      },
    )

    it.each([1, 2] as const)(
      "has the keys for the menu in seat %i, which leads nowhere else",
      async (seat) => {
        window.history.replaceState(null, "", `/?new&e2e=1&seat=${seat}`)
        await start()
        await openOther(seat === 1 ? 2 : 1)
        /** Goes on with the game until this is so. */
        const until = (check: () => void) =>
          vi.waitFor(() => {
            channels.deliver()
            check()
          })
        await until(() => expect(stateNow()!.step).toBeGreaterThan(2))
        send("keydown", "KeyE")
        await until(() =>
          expect(document.querySelector(".clock")).not.toBeNull(),
        )
        send("keyup", "KeyE")

        await act(async () => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
        })
        expect(
          screen.getByRole("button", { name: "Keep playing" }),
        ).toBeDefined()
        expect(screen.queryByRole("button", { name: /Leave/ })).toBeNull()
        const { step, players } = stateNow()!
        send("keydown", "ArrowUp")
        await until(() => expect(stateNow()!.step).toBeGreaterThan(step + 10))
        send("keyup", "ArrowUp")
        const placesOf = (all: typeof players) => all.map(({ place }) => place)
        expect(placesOf(stateNow()!.players)).toEqual(placesOf(players))
      },
    )

    it("follows window 1 from one game to the next", async () => {
      window.history.replaceState(null, "", "/?new&e2e=1&seat=2")
      await openOther(1)
      await start()
      await deliver()
      expect(stateNow()).toBeDefined()
      stopOther!()
      await deliver()
      expect(screen.getByRole("status").textContent).toContain("player 1")
      expect(document.querySelector("canvas")).toBeNull()
      expect(stateNow()).toBeUndefined()

      await openOther(1)
      expect(document.querySelectorAll("canvas")).toHaveLength(1)
      expect(stateNow()?.players).toHaveLength(2)
      await stop()
      expect(document.body.childElementCount).toBe(0)
      expect(window.__newGameTestApi).toBeUndefined()
    })

    it("says over the game when window 1 goes quiet", async () => {
      window.history.replaceState(null, "", "/?new&e2e=1&seat=2")
      await start()
      const other = await openOther(1)
      other()!.game!.stop()
      await vi.waitFor(
        () => expect(screen.getByRole("status").textContent).toMatch(/quiet/),
        { timeout: 4000 },
      )
      expect(document.querySelectorAll("canvas")).toHaveLength(1)
    })

    it("lets no rain be heard while window 1 is quiet, and then again", async () => {
      window.history.replaceState(null, "", "/?new&e2e=1&seat=2")
      await start()
      const other = await openOther(1)
      const isRaining = () => Howl.of("rain").playing()
      await vi.waitFor(() => expect(isRaining()).toBe(true))
      other()!.game!.stop()
      await vi.waitFor(() => expect(isRaining()).toBe(false), { timeout: 5000 })
      other()!.game!.start()
      await vi.waitFor(() => {
        channels.deliver()
        expect(isRaining()).toBe(true)
      })
    })

    it("says when the other window has another version", async () => {
      window.history.replaceState(null, "", "/?new&locale=en&seat=2")
      await start()
      const host = createWindowTransport(openChannel)
      host.listen((link) => link.send({ kind: "hello", version: 0 }))
      await deliver()
      expect(screen.getByRole("status").textContent).toMatch(/older version/)
      host.close()
    })

    it("begins shortly before an event for both, if asked to", async () => {
      const address = "/?new&e2e=1&seat=1&event=mouse"
      window.history.replaceState(null, "", address)
      await start()
      await openOther(2)
      await vi.waitFor(() => expect(stateNow()).toBeDefined())
      expectMouseOn(firstDayOf(LATER_EVENTS, "mouse", CONFIG), stateNow()!)
      expect(stateNow()!.players).toHaveLength(2)
    })

    it("begins on the evening before the second day for both, if asked to", async () => {
      window.history.replaceState(null, "", "/?new&e2e=1&seat=1&day=1")
      await start()
      await openOther(2)
      await vi.waitFor(() => expect(stateNow()).toBeDefined())
      expect(stateNow()!.players.map(pageOf)).toEqual(["report", "report"])
    })

    it("begins before the garbage truck comes for both, if asked to", async () => {
      const address = "/?new&e2e=1&seat=1&event=garbage"
      window.history.replaceState(null, "", address)
      await start()
      await openOther(2)
      await vi.waitFor(() => expect(stateNow()).toBeDefined())
      expect(isTruckToCome(stateNow()!, CONFIG)).toBe(true)
      expect(stateNow()!.players).toHaveLength(2)
    })

    it("leaves the seat when the game is stopped", async () => {
      window.history.replaceState(null, "", "/?new&seat=1")
      await start()
      const other = await openOther(2)
      expect(other()?.status).toBe("playing")
      await stop()
      await deliver()
      expect(other()?.status).toBe("waiting")
      expect(channels.count()).toBe(1)
    })

    it.each([
      ["&seat=2", true, 1],
      ["&seat=2", false, 0],
      // Another page may have gone on with it since, and it would save over that.
      ["", true, 1],
      ["", false, 0],
    ])(
      "with %j, when the page is shown again and was kept: %s, reloads %i times",
      async (seat, persisted, times) => {
        window.history.replaceState(null, "", `/?new${seat}`)
        await start()
        // A game alone is saved in its first step.
        if (!seat) await vi.waitFor(() => expect(localStorage).toHaveLength(1))
        const shown = () =>
          window.dispatchEvent(
            Object.assign(new Event("pageshow"), { persisted }),
          )
        shown()
        expect(reload).toHaveBeenCalledTimes(times)
        await stop()
        shown()
        expect(reload).toHaveBeenCalledTimes(times)
      },
    )

    it("doesn't reload away a game alone that the browser couldn't save", async () => {
      const setItem = vi.spyOn(Storage.prototype, "setItem")
      setItem.mockImplementation(() => {
        throw new DOMException("No", "QuotaExceededError")
      })
      window.history.replaceState(null, "", "/?new&e2e=1")
      await start()
      await vi.waitFor(() => expect(stateNow()!.step).toBeGreaterThan(1))
      const shown = () => {
        window.dispatchEvent(new Event("pagehide"))
        window.dispatchEvent(
          Object.assign(new Event("pageshow"), { persisted: true }),
        )
      }
      shown()
      expect(reload).not.toHaveBeenCalled()
      expect(stateNow()).toBeDefined()
      // It can by now, so nothing is lost.
      setItem.mockRestore()
      shown()
      expect(reload).toHaveBeenCalledOnce()
    })

    it("leaves a menu alone that the browser kept", async () => {
      window.history.replaceState(null, "", "/?new")
      await open()
      window.dispatchEvent(
        Object.assign(new Event("pageshow"), { persisted: true }),
      )
      expect(reload).not.toHaveBeenCalled()
    })

    it("says so when another window has the seat", async () => {
      vi.stubGlobal("navigator", {
        language: "en",
        getGamepads: () => [],
        locks: { request: () => Promise.reject(new Error("too late")) },
      })
      window.history.replaceState(null, "", "/?new&seat=1")
      await start()
      expect(screen.getByRole("status").textContent).toMatch(/already playing/)
      expect(channels.count()).toBe(0)
    })

    it("says so, and stands still, when the game can't be drawn", async () => {
      window.history.replaceState(null, "", "/?new&seat=2")
      FakeRenderer.canStart = false
      await start()
      await openOther(1)
      expect(screen.getByRole("alert").textContent).toContain("WebGL")
    })

    it.each(["", "&seat=3", "&seat=", "&seat=01"])(
      "plays alone and opens no channel with %j",
      async (seat) => {
        window.history.replaceState(null, "", `/?new&e2e=1${seat}`)
        await start()
        expect(stateNow()?.players).toHaveLength(1)
        expect(channels.count()).toBe(0)
      },
    )
  })

  describe("with a friend", () => {
    let net: ReturnType<typeof createFakeNetwork>
    let other: Room | undefined
    let otherView: RoomView | undefined
    beforeEach(() => {
      net = createFakeNetwork()
      network.now = net
      window.history.replaceState(null, "", "/?new&e2e=1")
    })
    afterEach(() => {
      other?.leave()
      if (otherView?.kind === "playing") otherView.game.stop()
      other = otherView = undefined
      delete window.__newGameTestBroker
      localStorage.clear()
      sessionStorage.clear()
    })

    const press = (name: string) =>
      act(async () => screen.getByRole("button", { name }).click())
    /** What they do in each step. */
    let theirs: PlayerInput = NO_INPUT
    /** The friend's side of the room, on another computer. */
    const options = {
      name: "Bo",
      controls: { update() {}, release() {}, takeInput: () => theirs },
      onChange(view: RoomView) {
        if (view.kind === "playing") view.game.start()
        otherView = view
      },
    }
    const openRoom = async () => {
      other = hostRoom({
        ...{
          ...options,
          rules: gameRules,
          seed: () => 1,
          makeCode: () => "ABC234",
        },
        openTransport: net.openTransport,
      })
      await vi.waitFor(() => expect(otherView?.kind).toBe("lobby"))
    }
    const joinThem = async () => {
      await openRoom()
      window.history.replaceState(null, "", "/?new&e2e=1#room=ABC234")
      await open()
      expect(net.peers).toHaveLength(1)
      await press("Join")
      await vi.waitFor(() =>
        expect(screen.getByRole("status").textContent).toMatch(/^Bo is here/),
      )
    }
    const startBoth = async () => {
      await press("Ready")
      await act(async () => other!.setReady(true))
      await vi.waitFor(() => expect(stateNow()?.players).toHaveLength(2))
    }

    it("reaches for nobody until somebody asks to", async () => {
      await open()
      await press("Play with a friend")
      await press("Join with a code")
      await new Promise((resolve) => setTimeout(resolve, 60))
      expect(net.peers).toEqual([])
    })

    /** Hosts in this page, with the friend on another computer. */
    const hostThem = async () => {
      await open()
      await press("Play with a friend")
      await press("Host a game")
      await vi.waitFor(() =>
        expect(document.querySelector(".code")).not.toBeNull(),
      )
      expect(net.peers[0].options).toMatchObject(PUBLIC_BROKER)
      const code = document.querySelector(".code")!.textContent
      other = joinRoom({
        ...{ ...options, rules: gameRules, token: createToken(), code },
        openTransport: net.openTransport,
      })
      await vi.waitFor(() =>
        expect(screen.getByRole("status").textContent).toMatch(/^Bo is here/),
      )
      await startBoth()
      return code
    }
    const escape = () =>
      act(async () => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
      })

    it("opens a room for them, and runs the game", async () => {
      const code = await hostThem()
      expect(stateNow()).toMatchObject({ playFrom: null })
      expect(document.querySelectorAll("canvas")).toHaveLength(1)
      expect(document.querySelector(".start")).toBeNull()
      await vi.waitFor(() => expect(stateNow()!.step).toBeGreaterThan(2))
      await act(async () => send("keydown", "KeyE"))
      await vi.waitFor(() =>
        expect(screen.getByText("Waiting for Bo")).toBeDefined(),
      )

      // The game goes on when they leave, and says so.
      await act(async () => other!.leave())
      await vi.waitFor(() =>
        expect(screen.getByText(/^Bo has left/)).toBeDefined(),
      )
      // The news is there at once, and the state has it from its next step.
      await vi.waitFor(() =>
        expect(stateNow()).toMatchObject({ players: [{}, { away: true }] }),
      )
      expect(document.querySelector(".news .code")!.textContent).toBe(code)
      expect(document.querySelectorAll("canvas")).toHaveLength(1)
    })

    it("joins them by a link, and goes back to the menu once they leave", async () => {
      await joinThem()
      await startBoth()
      expect(otherView?.kind).toBe("playing")
      await act(async () => other!.leave())
      await vi.waitFor(() =>
        expect(screen.getByRole("status").textContent).toMatch(
          /game has stopped/,
        ),
      )
      expect(document.querySelector("canvas")).toBeNull()
      expect(stateNow()).toBeUndefined()
      await press("Back to the menu")
      expect(playButton()).not.toBeNull()
    })

    it("goes on for both while one has the menu open, until they leave", async () => {
      await joinThem()
      await startBoth()
      await vi.waitFor(() => expect(stateNow()!.step).toBeGreaterThan(2))
      theirs = { ...NO_INPUT, interactPressed: true }
      await skipScene()
      theirs = NO_INPUT
      await escape()
      const { step, players } = stateNow()!
      send("keydown", "ArrowUp")
      await vi.waitFor(() =>
        expect(stateNow()!.step).toBeGreaterThan(step + 10),
      )
      send("keyup", "ArrowUp")
      expect(stateNow()!.players).toEqual(players)

      // It is the host's game, so nobody is asked.
      await press("Leave the game")
      expect(playButton()).not.toBeNull()
      expect(stateNow()).toBeUndefined()
      await vi.waitFor(() =>
        expect(otherView).toMatchObject({ news: { kind: "left" } }),
      )
    })

    it("lets it rain on for the host, who has the menu open", async () => {
      await hostThem()
      const isRaining = () => Howl.of("rain").playing()
      await vi.waitFor(() => expect(stateNow()!.step).toBeGreaterThan(2))
      theirs = { ...NO_INPUT, interactPressed: true }
      await skipScene()
      theirs = NO_INPUT
      const fade = vi.spyOn(Howl.of("rain"), "fade")
      await escape()
      const { step } = stateNow()!
      expect(isRaining()).toBe(true)
      expect(fade).not.toHaveBeenCalled()
      await vi.waitFor(() =>
        expect(stateNow()!.step).toBeGreaterThan(step + 10),
      )
      expect(fade).not.toHaveBeenCalled()
      expect(isRaining()).toBe(true)
    })

    it("goes on for the friend while the host has the menu, who is asked once", async () => {
      await hostThem()
      await vi.waitFor(() => expect(stateNow()!.step).toBeGreaterThan(2))
      theirs = { ...NO_INPUT, interactPressed: true }
      await skipScene()
      theirs = NO_INPUT
      await escape()
      const { step } = stateNow()!
      await vi.waitFor(() =>
        expect(stateNow()!.step).toBeGreaterThan(step + 10),
      )
      await press("Leave the game")
      expect(otherView).toMatchObject({ kind: "playing" })
      expect(stateNow()).toBeDefined()
      expect(screen.getByText(/It's saved, so you can host/)).toBeDefined()
      await press("Leave the game")
      expect(playButton()).not.toBeNull()
      await vi.waitFor(() =>
        expect(otherView).toEqual({ kind: "failed", problem: "gameOver" }),
      )
    })

    it("offers the menu when the host goes quiet", async () => {
      await joinThem()
      await startBoth()
      if (otherView?.kind === "playing") otherView.game.stop()
      await vi.waitFor(
        () => expect(screen.getByRole("status").textContent).toMatch(/quiet/),
        { timeout: 4000 },
      )
      await press("Back to the menu")
      expect(playButton()).not.toBeNull()
      expect(document.querySelector("canvas")).toBeNull()
      expect(stateNow()).toBeUndefined()
    })

    it("uses the broker of a browser test only in one", async () => {
      const broker = { ...PUBLIC_BROKER, host: "127.0.0.1" }
      window.__newGameTestBroker = broker
      for (const [search, host] of [
        ["?new&e2e=1", broker.host],
        ["?new", PUBLIC_BROKER.host],
      ]) {
        window.history.replaceState(null, "", `/${search}#room=ABC234`)
        await open()
        await press("Join")
        await vi.waitFor(() =>
          expect(net.peers.at(-1)?.options).toMatchObject({ host }),
        )
        await stop()
      }
    })

    it("reloads if the browser kept the page, as its link is gone", async () => {
      const shown = () =>
        window.dispatchEvent(
          Object.assign(new Event("pageshow"), { persisted: true }),
        )
      await joinThem()
      shown()
      expect(reload).toHaveBeenCalledOnce()
      await press("Leave the room")
      shown()
      expect(reload).toHaveBeenCalledOnce()
    })
  })

  it("takes the UI down when the game ends", async () => {
    await start()
    const root = document.body.lastElementChild
    expect(root?.childElementCount).toBe(1)

    await stop()
    expect(root?.childElementCount).toBe(0)
  })
})
