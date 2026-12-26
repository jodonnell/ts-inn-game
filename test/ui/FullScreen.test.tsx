// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import type { Menu } from "@/src/session/menu"
import { FullScreen } from "@/src/shared/ui/FullScreen"
import { GameMenu } from "@/src/shared/ui/GameMenu"
import { StartScreen } from "@/src/ui/StartScreen"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"

/** What jsdom has none of: a page that can fill the screen. */
let filling: Element | null
const change = (next: Element | null) => {
  filling = next
  document.dispatchEvent(new Event("fullscreenchange"))
}
const request = vi.fn(async () => change(document.documentElement))
const exit = vi.fn(async () => change(null))
const pretend = (isEnabled: boolean) => {
  const define = (on: object, name: string, get: () => unknown) =>
    Object.defineProperty(on, name, { configurable: true, get })
  define(document, "fullscreenEnabled", () => isEnabled)
  define(document, "fullscreenElement", () => filling)
  define(document, "exitFullscreen", () => exit)
  define(document.documentElement, "requestFullscreen", () => request)
}
beforeEach(() => {
  filling = null
  vi.clearAllMocks()
  pretend(true)
})
afterEach(() => {
  vi.unstubAllGlobals()
  for (const name of [
    "fullscreenEnabled",
    "fullscreenElement",
    "exitFullscreen",
  ])
    Reflect.deleteProperty(document, name)
  Reflect.deleteProperty(document.documentElement, "requestFullscreen")
})

const show = (locale: Locale = "en") =>
  render(<FullScreen words={createWords(locale)} />)
const button = (name: string) => screen.getByRole("button", { name })
const press = (name: string) =>
  act(async () => void fireEvent.click(button(name)))

describe("the button for the full screen", () => {
  it.each([
    ["en", "Full screen", "Leave full screen"],
    ["es", "Pantalla completa", "Salir de pantalla completa"],
  ] as const)(
    "fills the screen, and goes back: %s",
    async (locale, on, off) => {
      show(locale)
      await press(on)
      expect(request).toHaveBeenCalledOnce()
      await press(off)
      expect(exit).toHaveBeenCalledOnce()
      expect(button(on)).toBeDefined()
    },
  )

  it("knows when the browser itself leaves it", async () => {
    show()
    await press("Full screen")
    act(() => change(null))
    expect(button("Full screen")).toBeDefined()
  })

  it("asks for Escape to go on being the game's, where it can", async () => {
    const lock = vi.fn(async () => {})
    vi.stubGlobal("navigator", { keyboard: { lock } })
    show()
    await press("Full screen")
    expect(lock).toHaveBeenCalledExactlyOnceWith(["Escape"])
    await press("Leave full screen")
    expect(lock).toHaveBeenCalledOnce()
  })

  it("stays as it is if the browser refuses", async () => {
    request.mockRejectedValueOnce(new TypeError("Not allowed"))
    show()
    await press("Full screen")
    expect(button("Full screen")).toBeDefined()
  })

  it("isn't there where a page can't fill the screen, as on an iPhone", () => {
    pretend(false)
    show()
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("is in the first menu, and in the one over a game", () => {
    const words = createWords("en")
    const controls = createControls([])
    const view = { kind: "main" } as const
    const menu = { goBack() {} } as Menu
    const start = { view, menu, controls, builtAt: null }
    const first = render(<StartScreen words={words} start={start} />)
    expect(button("Full screen")).toBeDefined()
    first.unmount()
    render(
      <GameMenu
        words={words}
        controls={controls}
        menu={{ role: "alone", onLeave() {}, onOpen() {} }}
        isLost={false}
        onClose={() => {}}
      />,
    )
    expect(button("Full screen")).toBeDefined()
  })
})
