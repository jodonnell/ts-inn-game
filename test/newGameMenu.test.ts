// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  jukebox,
  soon,
  inCleanPage,
  open,
  playButton,
  start,
  stop,
  stateNow,
  send,
  skipScene,
} from "./game/page"
import { act, screen } from "@testing-library/react"
import { Howl, Howler } from "./shared/ui/fakeHowler"

describe("startGame", () => {
  inCleanPage()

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
      await soon(() => expect(stateNow()?.step).toBeGreaterThan(3))
      send("keyup", "KeyE")
      const { step } = stateNow()!
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(step + 2))
      expect(stateNow()).toMatchObject({ playFrom: null })
      await skipScene()
    })

    it("starts with a gamepad, whose button doesn't skip the scene too", async () => {
      const button = { pressed: false }
      const pad = { axes: [0, 0], buttons: [button] }
      vi.stubGlobal("navigator", { getGamepads: () => [pad] })
      await open()
      button.pressed = true
      await soon(() => expect(stateNow()?.step).toBeGreaterThan(3), {
        timeout: 4000,
      })
      expect(stateNow()).toMatchObject({ playFrom: null })
      button.pressed = false
      const { step } = stateNow()!
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(step + 1))
      button.pressed = true
      await soon(() => expect(stateNow()!.playFrom).not.toBeNull())
    })
  })

  describe("the music", () => {
    it("of later days is told of a game from its start to its end, and is silent on the first", async () => {
      await start()
      await skipScene()
      await soon(() => expect(jukebox.followed).toContain(null))
      expect(jukebox.followed.every((playing) => playing === null)).toBe(true)
      await stop()
      expect(jukebox.ended).toBe(1)
    })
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
      await soon(() =>
        expect(stateNow()!.step).toBeGreaterThan(before.step + 2),
      )
      expect(stateNow()!.players).toEqual(before.players)
      send("keyup", "ArrowUp")
      send("keydown", "ArrowUp")
      await soon(() => expect(stateNow()!.players).not.toEqual(before.players))
    })

    it("stops the rain of a game alone, which goes on with it", async () => {
      await start()
      const isRaining = () => Howl.of("rain").playing()
      await soon(() => expect(isRaining()).toBe(true))
      await skipScene()
      expect(isRaining()).toBe(true)
      await escape()
      await soon(() => expect(isRaining()).toBe(false), { timeout: 3000 })
      await escape()
      await soon(() => expect(isRaining()).toBe(true))
    })

    it("stops the music of a game alone, and is where it is turned down or off, for good", async () => {
      await start()
      await skipScene()
      await escape()
      expect(jukebox.isPaused).toBe(true)
      const press = (name: string) =>
        act(async () => screen.getByRole("button", { name }).click())
      expect(jukebox.volume).toBe(1)
      await press("Music: on")
      expect(jukebox.volume).toBeGreaterThan(0)
      expect(jukebox.volume).toBeLessThan(1)
      await press("Music: quiet")
      expect(jukebox.volume).toBe(0)
      await stop()
      jukebox.volume = 1
      await open()
      await act(async () =>
        screen.getByRole("button", { name: /^Continue/ }).click(),
      )
      expect(jukebox.volume).toBe(0)
      await skipScene()
      await escape()
      await press("Music: off")
      expect(jukebox.volume).toBe(1)
    })

    it("leaves one loop of rain, after another game is started too", async () => {
      await start()
      await soon(() => expect(Howl.started).toContain("rain"))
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
      await soon(() => expect(raining()).toHaveLength(1))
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
        screen.getByRole("button", { name: "Start a new game" }).click(),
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
})
