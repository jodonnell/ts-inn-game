import { beforeEach, describe, expect, it } from "vitest"
import { createControls, type Controls } from "@/src/shared/session/controls"
import type { Action, InputDevice } from "@/src/shared/session/devices"
import { NO_INPUT } from "@/src/shared/sim/input"

/** A device whose keys go down and up by hand. */
const fakeDevice = () => {
  const held = new Set<Action>()
  const pressed: Action[] = []
  const calls: string[] = []
  const device: InputDevice = {
    update: () => calls.push("update"),
    held: () => held,
    takePressed: () => pressed.splice(0),
    release: () => calls.push("release"),
    dispose: () => calls.push("dispose"),
  }
  return {
    device,
    calls,
    press(...actions: Action[]) {
      for (const action of actions) {
        held.add(action)
        pressed.push(action)
      }
    },
    letGo(...actions: Action[]) {
      actions.forEach((action) => held.delete(action))
    },
  }
}

describe("the controls", () => {
  let keyboard: ReturnType<typeof fakeDevice>
  let gamepad: ReturnType<typeof fakeDevice>
  let controls: Controls
  beforeEach(() => {
    keyboard = fakeDevice()
    gamepad = fakeDevice()
    controls = createControls([keyboard.device, gamepad.device])
  })

  it("does nothing while nothing is down", () => {
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })

  it("tells of each press once, until nobody asks any more", () => {
    const heard: Action[] = []
    const stop = controls.watchPresses((action) => heard.push(action))
    gamepad.press("menu")
    controls.takeInput()
    controls.takeInput()
    expect(heard).toEqual(["menu"])
    stop()
    gamepad.press("menu")
    controls.takeInput()
    expect(heard).toEqual(["menu"])
  })

  // The camera looks from the south-east: up the screen is north-west.
  it.each<[Action[], number, number]>([
    [["up"], -1, -1],
    [["right"], 1, -1],
    [["down"], 1, 1],
    [["left"], -1, 1],
    [["up", "right"], 0, -1],
    [["down", "right"], 1, 0],
    [["down", "left"], 0, 1],
    [["up", "left"], -1, 0],
    [["up", "down"], 0, 0],
    [["left", "right"], 0, 0],
    [["up", "down", "right"], 1, -1],
    [["up", "down", "left", "right"], 0, 0],
    // With nothing to answer, the arrows walk too.
    [["answerUp"], -1, -1],
    [["answerDown", "right"], 1, 0],
    [["answerUp", "down"], 0, 0],
    [["pick1"], 0, 0],
  ])("walks %j as %i, %i on the map", (actions, moveX, moveY) => {
    keyboard.press(...actions)
    expect(controls.takeInput()).toEqual({ ...NO_INPUT, moveX, moveY })
    expect(controls.takeInput()).toEqual({ ...NO_INPUT, moveX, moveY })
  })

  it("walks a step for a direction that is already let go", () => {
    keyboard.press("up")
    keyboard.letGo("up")
    expect(controls.takeInput()).toMatchObject({ moveX: -1, moveY: -1 })
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })

  it("runs while run is held, wherever they go", () => {
    keyboard.press("run", "up")
    const walks = { ...NO_INPUT, moveX: -1, moveY: -1 }
    expect(controls.takeInput()).toEqual({ ...walks, runs: true })
    expect(controls.takeInput()).toEqual({ ...walks, runs: true })
    keyboard.letGo("run")
    expect(controls.takeInput()).toEqual(walks)
  })

  it("does nothing with run alone", () => {
    keyboard.press("run")
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })

  it("combines what is down on every device", () => {
    keyboard.press("up")
    gamepad.press("right")
    expect(controls.takeInput()).toMatchObject({ moveX: 0, moveY: -1 })
  })

  it("presses interact once, and then holds it", () => {
    keyboard.press("interact")
    const held = { ...NO_INPUT, interactHeld: true }
    expect(controls.takeInput()).toEqual({ ...held, interactPressed: true })
    expect(controls.takeInput()).toEqual(held)
    keyboard.letGo("interact")
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })

  it("still presses interact if it is already up again, without holding", () => {
    gamepad.press("interact")
    gamepad.letGo("interact")
    expect(controls.takeInput()).toEqual({
      ...NO_INPUT,
      interactPressed: true,
    })
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })

  it("takes a press on each device before a step as one", () => {
    keyboard.press("interact")
    gamepad.press("interact")
    expect(controls.takeInput().interactPressed).toBe(true)
    expect(controls.takeInput().interactPressed).toBe(false)
  })

  it("takes several presses on one device before a step as one", () => {
    for (let i = 0; i < 2; i += 1) {
      keyboard.press("interact")
      keyboard.letGo("interact")
    }
    expect(controls.takeInput().interactPressed).toBe(true)
    expect(controls.takeInput().interactPressed).toBe(false)
  })

  it("looks at every device again", () => {
    controls.update()
    expect(keyboard.calls).toEqual(["update"])
    expect(gamepad.calls).toEqual(["update"])
  })

  it("lets go of everything", () => {
    controls.release()
    expect(keyboard.calls).toEqual(["release"])
    expect(gamepad.calls).toEqual(["release"])
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })

  it("disposes of every device", () => {
    controls.dispose()
    expect(keyboard.calls).toEqual(["dispose"])
    expect(gamepad.calls).toEqual(["dispose"])
  })
})
