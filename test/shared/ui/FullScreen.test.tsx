// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { FullScreen } from "@/src/shared/ui/FullScreen"
import { GameMenu } from "@/src/shared/ui/GameMenu"
import type { MenuControls } from "@/src/shared/session/devices"
import { NO_INPUT } from "@/src/shared/sim/input"
import { TOY_WORDS as words } from "./toyWords"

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

const show = () => render(<FullScreen words={words} />)
const button = (name: string) => screen.getByRole("button", { name })
const press = (name: string) =>
  act(async () => void fireEvent.click(button(name)))

describe("the button for the full screen", () => {
  it("fills the screen, and goes back", async () => {
    show()
    await press("fullScreen")
    expect(request).toHaveBeenCalledOnce()
    await press("leaveFullScreen")
    expect(exit).toHaveBeenCalledOnce()
    expect(button("fullScreen")).toBeDefined()
  })

  it("knows when the browser itself leaves it", async () => {
    show()
    await press("fullScreen")
    act(() => change(null))
    expect(button("fullScreen")).toBeDefined()
  })

  it("asks for Escape to go on being the game's, where it can", async () => {
    const lock = vi.fn(async () => {})
    vi.stubGlobal("navigator", { keyboard: { lock } })
    show()
    await press("fullScreen")
    expect(lock).toHaveBeenCalledExactlyOnceWith(["Escape"])
    await press("leaveFullScreen")
    expect(lock).toHaveBeenCalledOnce()
  })

  it("stays as it is if the browser refuses", async () => {
    request.mockRejectedValueOnce(new TypeError("Not allowed"))
    show()
    await press("fullScreen")
    expect(button("fullScreen")).toBeDefined()
  })

  it("isn't there where a page can't fill the screen, as on an iPhone", () => {
    pretend(false)
    show()
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("is in the menu over a game", () => {
    const controls: MenuControls = {
      ...{ update() {}, release() {}, takeInput: () => NO_INPUT },
      watchPresses: () => () => {},
    }
    render(
      <GameMenu
        {...{ words, controls }}
        menu={{ role: "host", onLeave() {}, onOpen() {} }}
        isLost={false}
        onClose={() => {}}
      />,
    )
    expect(button("fullScreen")).toBeDefined()
  })
})
