// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { act, cleanup, render, screen } from "@testing-library/react"
import { HowToPlay } from "@/src/ui/HowToPlay"
import { createWords } from "@/src/ui/words"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("tells what a gamepad does while there is one", async () => {
  let pads: (object | null)[] = [null]
  vi.stubGlobal("navigator", { getGamepads: () => pads })
  render(<HowToPlay words={createWords("en")} />)
  const about = () => screen.queryByText(/^Gamepad: /)
  expect(about()).toBeNull()

  pads = [null, {}]
  await act(async () => window.dispatchEvent(new Event("gamepadconnected")))
  expect(about()).not.toBeNull()

  pads = [null, null]
  await act(async () => window.dispatchEvent(new Event("gamepaddisconnected")))
  expect(about()).toBeNull()
})

it("tells that Enter does what E does", () => {
  render(<HowToPlay words={createWords("en")} />)
  const keysOf = (what: string) =>
    [
      ...screen.getByText(what).previousElementSibling!.querySelectorAll("kbd"),
    ].map((key) => key.textContent)
  const words = createWords("en")
  expect(keysOf(words.menu("act"))).toEqual(["E", "Enter"])
  expect(keysOf(words.menu("work"))).toEqual(["E", "Enter"])
})

it.each([
  ["en", "left mouse button"],
  ["es", "botón izquierdo del ratón"],
] as const)("tells that the mouse runs too, in %s", (locale, button) => {
  const words = createWords(locale)
  render(<HowToPlay words={words} />)
  const keys = screen.getByText(words.menu("run")).previousElementSibling
  expect(keys?.textContent).toContain("Shift")
  expect(keys?.textContent).toContain(button)
})
