// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import {
  createControls,
  type Action,
  type InputDevice,
} from "@/src/session/controls"
import { App } from "@/src/ui/App"

describe("the start screen", () => {
  const onPlay = vi.fn()
  /** What goes down on the player's device, once it is looked at. */
  let down: Action[]
  const device: InputDevice = {
    held: () => new Set(),
    takePressed: () => down.splice(0),
    release() {},
    dispose() {},
  }
  beforeEach(() => {
    down = []
  })
  const show = (locale: "en" | "es" = "en") => {
    const start = { controls: createControls([device]), onPlay }
    return render(
      <App locale={locale} playing={null} notice={null} start={start} />,
    )
  }

  it.each([
    ["en", "Play"],
    ["es", "Jugar"],
  ] as const)("has the game's name and one button, in %s", (locale, play) => {
    show(locale)
    expect(screen.getByRole("heading").textContent).toBe("Inn Game")
    const button = screen.getByRole("button")
    expect(button.textContent).toBe(play)
    // Enter and Space press what has focus.
    expect(document.activeElement).toBe(button)
    fireEvent.mouseDown(document.querySelector(".start")!)
    expect(onPlay).not.toHaveBeenCalled()
    fireEvent.click(button)
    expect(onPlay).toHaveBeenCalledTimes(1)
  })

  it("keeps the button in focus when something beside it is clicked", () => {
    show()
    const isDefault = fireEvent.mouseDown(document.querySelector(".start")!)
    expect(isDefault).toBe(false)
  })

  it("starts with E or a gamepad too, until it is gone", async () => {
    const { unmount } = show()
    down = ["up"]
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(down).toEqual([])
    expect(onPlay).not.toHaveBeenCalled()
    down = ["interact"]
    await vi.waitFor(() => expect(onPlay).toHaveBeenCalledTimes(1))
    unmount()
    down = ["interact"]
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(onPlay).toHaveBeenCalledTimes(1)
  })
})
