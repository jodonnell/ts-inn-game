// @vitest-environment jsdom
import { afterAll, describe, expect, it, vi } from "vitest"
import {
  paint,
  buildInnScene,
  soon,
  inCleanPage,
  open,
  playButton,
  start,
  stop,
  stateNow,
  send,
  heardBesidesRain,
  skipScene,
  leaveBedroom,
} from "./game/page"
import { act, fireEvent, screen } from "@testing-library/react"
import type { Mesh, OrthographicCamera, Scene } from "three"
import { CONFIG } from "@/src/sim/config"
import { createWords } from "@/src/ui/words"
import { LOCALES } from "@/src/shared/ui/locale"
import { writeSave } from "@/src/save/format"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { middleOf } from "@/src/shared/sim/places"
import { FakeRenderer } from "./shared/render/fakeRenderer"
import { Howl, Howler } from "./shared/ui/fakeHowler"

describe("startGame", () => {
  inCleanPage()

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
    await soon(() => expect(stateNow()!.playFrom).not.toBeNull())
    await soon(() => expect(document.querySelector(".clock")).not.toBeNull())
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull()
  })

  it("has the floors and walls painted on the first screen already", async () => {
    paint.ahead = 0
    await open()
    expect(playButton()).not.toBeNull()
    expect(paint.ahead).toBe(1)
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
    await soon(() => expect(screen.getByRole("time")).toBeDefined())
    expect(document.querySelector("canvas")!.style.filter).toBe("")
    await act(async () => send("keydown", "KeyE"))
    await soon(() => expect(heardBesidesRain()).toEqual(["rustle"]), {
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
    await soon(() => expect(Howl.started).toContain("voice"), {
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
    await soon(() => {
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
    await soon(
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
    await soon(() => expect(stateNow()!.step).toBeGreaterThan(5))
    expect(stateNow()).toMatchObject({ playFrom: null })
    expect(stateNow()!.players).toEqual(before.players)
    expect(Howl.of("bell").playing()).toBe(true)

    await skipScene()
    await soon(() => expect(Howl.of("bell").playing()).toBe(false))
  })

  it("draws the player's room as the game goes on", async () => {
    await start()
    expect(document.querySelectorAll("canvas")).toHaveLength(1)
    const { drawings } = FakeRenderer.last
    await soon(() =>
      expect(drawings.at(-1)).toEqual(
        expect.arrayContaining(["p1", "furniture"]),
      ),
    )
    expect(drawings.at(-1)).not.toContain("soaked-guest")
    await skipScene()
    await leaveBedroom()
    await soon(() =>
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
    await soon(() => expect(shown()).toBeLessThan(before))
  })

  /** The inn as it is with no words on it, whatever the language. */
  let wanted: ReturnType<typeof buildInnScene> | undefined
  afterAll(() => wanted?.dispose())
  it.each(LOCALES)("names no room on its key or door in %s", async (locale) => {
    window.history.replaceState(null, "", `/?new&e2e=1&locale=${locale}`)
    await start()
    const placesOn = (scene: Scene) =>
      (scene.getObjectByName("key rack") as Mesh).geometry.getAttribute(
        "position",
      ).array
    const [[scene]] = FakeRenderer.last.drawScene.mock.calls
    wanted ??= buildInnScene(innWorld, CONFIG, {})
    expect(placesOn(scene)).toEqual(placesOn(wanted.scene))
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
    await soon(() =>
      expect(FakeRenderer.last.drawings.at(-1)).toContain("guest: talk"),
    )
    expect(stateNow()).toBeUndefined()
    expect(screen.queryByText(/^Friday, Spring 13/)).toBeNull()
    await stop()
    expect(document.querySelector("canvas")).toBeNull()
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
    await soon(() => expect(stateNow()?.step).toBeGreaterThan(4))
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
    await soon(() =>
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

  it("takes the UI down when the game ends", async () => {
    await start()
    const root = document.body.lastElementChild
    expect(root?.childElementCount).toBe(1)

    await stop()
    expect(root?.childElementCount).toBe(0)
  })
})
