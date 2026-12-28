// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { createControls } from "@/src/session/controls"
import type { Action } from "@/src/shared/session/devices"
import { createZoom } from "@/src/session/zoom"

const press = (
  code: string,
  init: KeyboardEventInit = {},
  target: EventTarget = window,
) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { code, bubbles: true, ...init }),
  )
const [CLOSER, USUAL, FURTHER] = ["KeyI", "KeyO", "KeyP"]

/** A notch of a usual mouse wheel, in pixels. Down is further away. */
const NOTCH = 100
const roll = (deltaY: number, init: WheelEventInit = {}) =>
  window.dispatchEvent(new WheelEvent("wheel", { deltaY, ...init }))

describe("the zoom", () => {
  let zoom: ReturnType<typeof createZoom>
  /** Presses a button of a gamepad. */
  let push: (action: Action) => void
  let isShown: boolean
  beforeEach(() => {
    isShown = true
    const down: Action[] = []
    const controls = createControls([
      {
        held: () => new Set(),
        takePressed: () => down.splice(0),
        release() {},
        dispose() {},
      },
    ])
    push = (action) => {
      down.push(action)
      controls.takeInput(null)
    }
    zoom = createZoom(controls, () => isShown)
  })
  afterEach(() => {
    zoom.dispose()
    document.body.replaceChildren()
  })

  it("goes closer and further with the wheel, and back to where it was", () => {
    expect(zoom.level()).toBe(1)
    roll(-NOTCH)
    expect(zoom.level()).toBeGreaterThan(1)
    roll(NOTCH)
    expect(zoom.level()).toBeCloseTo(1)
    roll(NOTCH)
    expect(zoom.level()).toBeLessThan(1)
  })

  it("stays as it is while the inn isn't shown", () => {
    isShown = false
    roll(-NOTCH)
    press(CLOSER)
    push("zoomIn")
    expect(zoom.level()).toBe(1)
    isShown = true
    push("zoomIn")
    expect(zoom.level()).toBeGreaterThan(1)
  })

  it("goes by how far a trackpad scrolls", () => {
    roll(-NOTCH)
    const notch = zoom.level()
    press(USUAL)
    for (let i = 0; i < 10; i += 1) roll(-NOTCH / 10)
    expect(zoom.level()).toBeCloseTo(notch)
  })

  it("takes a wheel that counts in lines too", () => {
    roll(-3, { deltaMode: WheelEvent.DOM_DELTA_LINE })
    const lines = zoom.level()
    press(USUAL)
    roll(-3)
    expect(lines).toBeGreaterThan(zoom.level())
  })

  it("takes the wheel while Shift is down to run, which turns it sideways", () => {
    roll(0, { deltaX: -NOTCH, shiftKey: true })
    expect(zoom.level()).toBeGreaterThan(1)
    press(USUAL)
    roll(0, { deltaX: -NOTCH })
    expect(zoom.level()).toBe(1)
  })

  it("goes closer, back to usual and further with C, R and L in Dvorak", () => {
    press(CLOSER)
    const once = zoom.level()
    expect(once).toBeGreaterThan(1)
    // Held down
    press(CLOSER, { repeat: true })
    expect(zoom.level()).toBeGreaterThan(once)
    press(USUAL)
    expect(zoom.level()).toBe(1)
    press(FURTHER)
    expect(zoom.level()).toBeLessThan(1)
  })

  it("goes closer, back to usual and further with a gamepad", () => {
    push("zoomIn")
    expect(zoom.level()).toBeGreaterThan(1)
    push("zoomUsual")
    expect(zoom.level()).toBe(1)
    push("zoomOut")
    expect(zoom.level()).toBeLessThan(1)
  })

  it("ends somewhere both ways, and turns back from there at once", () => {
    for (const [on, back] of [
      [CLOSER, FURTHER],
      [FURTHER, CLOSER],
    ]) {
      for (let i = 0; i < 100; i += 1) press(on)
      const end = zoom.level()
      press(on)
      expect(zoom.level()).toBe(end)
      press(back)
      expect(zoom.level()).not.toBe(end)
    }
  })

  it("leaves the browser its own zoom and shortcuts", () => {
    for (const init of [{ ctrlKey: true }, { metaKey: true }]) {
      roll(-NOTCH, init)
      press(FURTHER, init)
    }
    press(FURTHER, { altKey: true })
    expect(zoom.level()).toBe(1)
  })

  it("stays as it is while something is typed, or a menu or page is open", () => {
    const field = document.createElement("input")
    document.body.append(field)
    press(CLOSER, {}, field)
    expect(zoom.level()).toBe(1)

    const menu = document.createElement("div")
    menu.setAttribute("aria-modal", "true")
    document.body.append(menu)
    press(CLOSER)
    push("zoomIn")
    roll(-NOTCH)
    expect(zoom.level()).toBe(1)
    menu.remove()
    press(CLOSER)
    expect(zoom.level()).toBeGreaterThan(1)
  })

  it("doesn't mind a page that is only there to be painted once", () => {
    const warmUp = document.createElement("div")
    warmUp.setAttribute("inert", "")
    warmUp.innerHTML = `<div aria-modal="true"></div>`
    document.body.append(warmUp)
    press(CLOSER)
    expect(zoom.level()).toBeGreaterThan(1)
  })

  it("listens no more once it is disposed of", () => {
    zoom.dispose()
    press(CLOSER)
    push("zoomIn")
    roll(-NOTCH)
    expect(zoom.level()).toBe(1)
  })
})
