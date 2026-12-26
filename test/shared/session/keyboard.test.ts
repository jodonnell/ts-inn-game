// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { InputDevice } from "@/src/shared/session/devices"
import { createKeyboard } from "@/src/shared/session/keyboard"

const key = (
  type: "keydown" | "keyup",
  code: string,
  init: KeyboardEventInit = {},
) => {
  const event = new KeyboardEvent(type, { code, cancelable: true, ...init })
  window.dispatchEvent(event)
  return event
}

describe("the keyboard", () => {
  let keyboard: InputDevice
  beforeEach(() => {
    keyboard = createKeyboard()
  })
  afterEach(() => keyboard.dispose())

  const held = () => [...keyboard.held()]
  const pressed = () => [...keyboard.takePressed()]

  it.each([
    ["KeyW", "up"],
    ["ArrowUp", "answerUp"],
    ["KeyS", "down"],
    ["ArrowDown", "answerDown"],
    ["KeyA", "left"],
    ["ArrowLeft", "left"],
    ["KeyD", "right"],
    ["ArrowRight", "right"],
    ["KeyE", "interact"],
    ["Enter", "interact"],
    ["NumpadEnter", "interact"],
    ["KeyQ", "rightWithYou"],
    ["KeyF", "fastForward"],
    ["ShiftLeft", "run"],
    ["ShiftRight", "run"],
    ["Digit1", "pick1"],
    ["Numpad2", "pick2"],
    ["Digit3", "pick3"],
    ["Numpad4", "pick4"],
  ])("holds %s for %s until it is let go", (code, action) => {
    key("keydown", code)
    expect(held()).toEqual([action])
    key("keyup", code)
    expect(held()).toEqual([])
  })

  it("ignores other keys", () => {
    expect(key("keydown", "KeyR").defaultPrevented).toBe(false)
    expect(held()).toEqual([])
  })

  it("leaves what is typed in a text field alone", () => {
    const field = document.createElement("input")
    const button = document.createElement("button")
    document.body.append(field, button)
    const type = (target: HTMLElement, code: string) => {
      const init = { code, cancelable: true, bubbles: true }
      const event = new KeyboardEvent("keydown", init)
      target.dispatchEvent(event)
      return event.defaultPrevented
    }
    for (const code of ["KeyW", "KeyE", "ArrowLeft", "Enter"])
      expect(type(field, code)).toBe(false)
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])
    expect(type(button, "KeyE")).toBe(true)
    expect(pressed()).toEqual(["interact"])
    // What was held before doesn't stick.
    const up = new KeyboardEvent("keyup", { code: "KeyE", bubbles: true })
    field.dispatchEvent(up)
    expect(held()).toEqual([])
    field.remove()
    button.remove()
  })

  it.each(["button", "summary"])(
    "leaves Enter to a %s with the focus, which it presses by itself",
    (name) => {
      const element = document.createElement(name)
      const inside = document.createElement("span")
      element.append(inside)
      document.body.append(element)
      for (const target of [element, inside]) {
        const init = { code: "Enter", cancelable: true, bubbles: true }
        const event = new KeyboardEvent("keydown", init)
        target.dispatchEvent(event)
        expect(event.defaultPrevented).toBe(false)
      }
      expect(held()).toEqual([])
      expect(pressed()).toEqual([])
      element.remove()
    },
  )

  it("keeps its own keys from scrolling the page", () => {
    expect(key("keydown", "ArrowDown").defaultPrevented).toBe(true)
  })

  it("cheats once for each press of M with Shift, and still runs", () => {
    const shifted = { shiftKey: true }
    key("keydown", "ShiftLeft", shifted)
    pressed()
    for (let i = 0; i < 2; i += 1) {
      key("keydown", "KeyM", shifted)
      key("keydown", "KeyM", { ...shifted, repeat: true })
      key("keyup", "KeyM", shifted)
    }
    expect(pressed()).toEqual(["cheat", "cheat"])
    expect(held()).toEqual(["run"])
  })

  it("does nothing for M without Shift, also if that comes while it is down", () => {
    expect(key("keydown", "KeyM").defaultPrevented).toBe(false)
    key("keydown", "ShiftLeft", { shiftKey: true })
    key("keydown", "KeyM", { shiftKey: true, repeat: true })
    expect(pressed()).toEqual(["run"])
  })

  it("doesn't cheat for a capital M that is typed in a field", () => {
    const field = document.createElement("input")
    document.body.append(field)
    const init = { code: "KeyM", key: "M", shiftKey: true, bubbles: true }
    field.dispatchEvent(new KeyboardEvent("keydown", init))
    expect(pressed()).toEqual([])
    field.remove()
  })

  it("holds on while either of two keys for the same thing is down", () => {
    key("keydown", "KeyW")
    key("keydown", "Digit1")
    key("keydown", "Numpad1")
    key("keyup", "Digit1")
    expect(held()).toEqual(["up", "pick1"])
  })

  it("hands out a press once, even if it is already over", () => {
    key("keydown", "KeyE")
    key("keyup", "KeyE")
    expect(held()).toEqual([])
    expect(pressed()).toEqual(["interact"])
    expect(pressed()).toEqual([])
  })

  it("hands out every press in the order they went down, with repeats", () => {
    const tap = (code: string) => {
      key("keydown", code)
      key("keyup", code)
    }
    for (const code of ["KeyE", "ArrowDown", "KeyS", "KeyS", "KeyE"]) tap(code)
    expect(pressed()).toEqual([
      ...["interact", "answerDown", "down", "down", "interact"],
    ])
    expect(pressed()).toEqual([])
  })

  it("doesn't take a repeating key for a press", () => {
    key("keydown", "KeyE")
    pressed()
    key("keydown", "KeyE", { repeat: true })
    expect(pressed()).toEqual([])
  })

  it("leaves shortcuts to the browser", () => {
    for (const modifier of ["ctrlKey", "metaKey", "altKey"]) {
      const event = key("keydown", "KeyD", { [modifier]: true })
      expect(event.defaultPrevented).toBe(false)
    }
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])
  })

  it("lets go of everything when asked, until keys go down anew", () => {
    key("keydown", "KeyE")
    key("keydown", "KeyW")
    keyboard.release()
    key("keydown", "KeyE", { repeat: true })
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])

    key("keyup", "KeyE")
    key("keydown", "KeyE")
    expect(held()).toEqual(["interact"])
    expect(pressed()).toEqual(["interact"])
  })

  it("lets go of everything when the window loses focus", () => {
    key("keydown", "KeyE")
    window.dispatchEvent(new Event("blur"))
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])
  })

  it("lets go of everything with Cmd, as a Mac hides the keys let go with it", () => {
    key("keydown", "KeyD")
    key("keyup", "MetaLeft", { key: "Meta" })
    expect(held()).toEqual([])
  })

  it("stops listening once disposed", () => {
    key("keydown", "KeyW")
    keyboard.dispose()
    expect(held()).toEqual([])
    expect(key("keydown", "KeyE").defaultPrevented).toBe(false)
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])
  })

  it("keeps its own keys from scrolling the page as they repeat", () => {
    key("keydown", "ArrowDown")
    const event = key("keydown", "ArrowDown", { repeat: true })
    expect(event.defaultPrevented).toBe(true)
  })

  it("walks on after Cmd if the key turns out to be down still", () => {
    key("keydown", "KeyD")
    pressed()
    key("keyup", "MetaLeft", { key: "Meta" })
    key("keydown", "KeyD", { repeat: true })
    expect(held()).toEqual(["right"])
    expect(pressed()).toEqual([])
  })

  it("doesn't go on holding E after Cmd", () => {
    key("keydown", "KeyE")
    key("keyup", "MetaLeft", { key: "Meta" })
    key("keydown", "KeyE", { repeat: true })
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])
  })

  it.each([
    ["everything is let go", () => keyboard.release()],
    ["focus is lost", () => window.dispatchEvent(new Event("blur"))],
  ])("doesn't walk on after Cmd once %s", (_, letGo) => {
    key("keydown", "KeyD")
    key("keyup", "MetaLeft", { key: "Meta" })
    letGo()
    key("keydown", "KeyD", { repeat: true })
    expect(held()).toEqual([])

    key("keydown", "KeyW")
    letGo()
    key("keydown", "KeyW", { repeat: true })
    expect(held()).toEqual([])
  })
})
