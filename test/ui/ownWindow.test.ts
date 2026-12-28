// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { hasOwnWindow } from "@/src/ui/ownWindow"

/** What jsdom has none of: how the browser shows the page. */
const pretend = (mode: string, canFill = true) => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === `(display-mode: ${mode})`,
  }))
  Object.defineProperty(document, "fullscreenEnabled", {
    configurable: true,
    value: canFill,
  })
}
afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, "fullscreenEnabled")
})

describe("a window of the game's own", () => {
  it.each(["standalone", "fullscreen"])(
    "is one that Chrome opened as an app: %s",
    (mode) => {
      pretend(mode)
      expect(hasOwnWindow()).toBe(true)
    },
  )

  it("isn't a tab of a browser", () => {
    pretend("browser")
    expect(hasOwnWindow()).toBe(false)
  })

  it("isn't on an iPhone's home screen, where a page can't close itself", () => {
    pretend("standalone", false)
    expect(hasOwnWindow()).toBe(false)
  })
})
