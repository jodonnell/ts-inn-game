// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { act, render, screen } from "@testing-library/react"
import { HowToPlay } from "@/src/ui/HowToPlay"
import { createWords } from "@/src/ui/words"

afterEach(() => vi.unstubAllGlobals())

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
