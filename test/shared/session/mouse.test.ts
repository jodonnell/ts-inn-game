// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { InputDevice } from "@/src/shared/session/devices"
import { createMouse } from "@/src/shared/session/mouse"

const LEFT = 0
const RIGHT = 2

const mouse = (type: "mousedown" | "mouseup", button: number) =>
  document.body.dispatchEvent(new MouseEvent(type, { button, bubbles: true }))

describe("the mouse", () => {
  let device: InputDevice
  beforeEach(() => {
    device = createMouse()
  })
  afterEach(() => device.dispose())

  const held = () => [...device.held()]

  it("runs while its left button is held", () => {
    mouse("mousedown", LEFT)
    expect(held()).toEqual(["run"])
    mouse("mouseup", RIGHT)
    expect(held()).toEqual(["run"])
    mouse("mouseup", LEFT)
    expect(held()).toEqual([])
  })

  it("does nothing with its other buttons", () => {
    mouse("mousedown", RIGHT)
    expect(held()).toEqual([])
  })

  it.each([
    ["when asked", () => device.release()],
    [
      "when the window loses focus",
      () => window.dispatchEvent(new Event("blur")),
    ],
    [
      "when something is dragged, which hides the button let go",
      () => window.dispatchEvent(new Event("dragstart")),
    ],
  ])("lets go %s", (_, letGo) => {
    mouse("mousedown", LEFT)
    letGo()
    expect(held()).toEqual([])
  })

  it("stops listening once disposed", () => {
    mouse("mousedown", LEFT)
    device.dispose()
    expect(held()).toEqual([])
    mouse("mousedown", LEFT)
    expect(held()).toEqual([])
  })
})
