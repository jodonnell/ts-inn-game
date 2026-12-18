// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, screen } from "@testing-library/react"
import { startGame } from "@/src/newGame"
import { FakeRenderer } from "./render/fakeRenderer"

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: (await import("./render/fakeRenderer")).FakeRenderer,
}))

describe("startGame", () => {
  let stopGame: (() => void) | undefined
  const start = () =>
    act(async () => {
      stopGame = startGame()
    })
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
  })
  afterEach(async () => {
    await stop()
    document.body.replaceChildren()
    window.history.replaceState(null, "", "/")
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  const stateNow = () => window.__newGameTestApi?.getState()

  it("adds the React UI to the page, keeping what is there", async () => {
    document.body.innerHTML = "<p>Already here</p>"

    await start()

    expect(screen.getByText(/^Friday, Spring 13/)).toBeDefined()
    expect(screen.getByText("Go into Room 1")).toBeDefined()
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
    const clock = screen.getByText(new RegExp(`^${date}`))
    const language = date.startsWith("Friday") ? "en" : "es"
    expect(clock.closest("[lang]")?.getAttribute("lang")).toBe(language)
  })

  it("shows over the game what changes in it", async () => {
    await start()
    expect(screen.getByText("Go into Room 1")).toBeDefined()
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyE" }))
    await vi.waitFor(() =>
      expect(screen.getByText("Go out to the hallway")).toBeDefined(),
    )
  })

  it("runs a game with one player, who walks with the keys", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    await start()
    const before = stateNow()?.players ?? []
    expect(before).toHaveLength(1)

    window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp" }))
    await vi.waitFor(() => {
      const [{ place }] = stateNow()?.players ?? []
      expect(place.x).toBeLessThan(before[0].place.x)
      expect(place.y).toBeLessThan(before[0].place.y)
    })
  })

  it("draws the player's room as the game goes on", async () => {
    await start()
    expect(document.querySelectorAll("canvas")).toHaveLength(1)
    const { drawings } = FakeRenderer.last
    await vi.waitFor(() =>
      expect(drawings.at(-1)).toEqual(
        expect.arrayContaining(["p1", "soaked-guest", "key rack"]),
      ),
    )
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyE" }))
    await vi.waitFor(() => expect(drawings.at(-1)).toContain("bed-1: made"))
    expect(drawings.at(-1)).not.toContain("soaked-guest")
  })

  it("says so and runs no game when the browser can't draw it", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    FakeRenderer.canStart = false
    await start()
    expect(screen.getByRole("alert")).toBeDefined()
    expect(document.querySelector("canvas")).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(stateNow()?.step).toBe(0)

    await stop()
    expect(document.body.childElementCount).toBe(0)
  })

  it("walks with a gamepad too", async () => {
    window.history.replaceState(null, "", "/?new&e2e=1")
    const pad = { axes: [1, 0], buttons: [] }
    let pads: object[] = []
    vi.stubGlobal("navigator", { getGamepads: () => pads })
    await start()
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
    const open = new Set<string>()
    const trackListeners = (name: string, target: Window | Document) => {
      const add = target.addEventListener.bind(target)
      const remove = target.removeEventListener.bind(target)
      vi.spyOn(target, "addEventListener").mockImplementation(
        (type: string, listener: EventListenerOrEventListenerObject) => {
          open.add(`${name} ${type}`)
          add(type, listener)
        },
      )
      vi.spyOn(target, "removeEventListener").mockImplementation(
        (type: string, listener: EventListenerOrEventListenerObject) => {
          open.delete(`${name} ${type}`)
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
    expect([...open]).toEqual(
      expect.arrayContaining(["window keydown", "document visibilitychange"]),
    )
    expect(requestFrame).toHaveBeenCalled()
    await stop()

    expect([...open]).toEqual([])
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
