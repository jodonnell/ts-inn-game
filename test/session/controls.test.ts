import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  createControls,
  type Action,
  type Controls,
  type InputDevice,
} from "@/src/session/controls"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/sim/input"
import { told } from "./told"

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
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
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
  ])("walks %j as %i, %i on the map", (actions, moveX, moveY) => {
    keyboard.press(...actions)
    expect(controls.takeInput(null)).toEqual({ ...NO_INPUT, moveX, moveY })
    expect(controls.takeInput(null)).toEqual({ ...NO_INPUT, moveX, moveY })
  })

  it("walks a step for a direction that is already let go", () => {
    keyboard.press("up")
    keyboard.letGo("up")
    expect(controls.takeInput(null)).toMatchObject({ moveX: -1, moveY: -1 })
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("combines what is down on every device", () => {
    keyboard.press("up")
    gamepad.press("right")
    expect(controls.takeInput(null)).toMatchObject({ moveX: 0, moveY: -1 })
  })

  it("presses interact once, and then holds it", () => {
    keyboard.press("interact")
    const held = { ...NO_INPUT, interactHeld: true }
    expect(controls.takeInput(null)).toEqual({ ...held, interactPressed: true })
    expect(controls.takeInput(null)).toEqual(held)
    keyboard.letGo("interact")
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("still presses interact if it is already up again, without holding", () => {
    gamepad.press("interact")
    gamepad.letGo("interact")
    expect(controls.takeInput(null)).toEqual({
      ...NO_INPUT,
      interactPressed: true,
    })
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("takes a press on each device before a step as one", () => {
    keyboard.press("interact")
    gamepad.press("interact")
    expect(controls.takeInput(null).interactPressed).toBe(true)
    expect(controls.takeInput(null).interactPressed).toBe(false)
  })

  it("takes several presses on one device before a step as one", () => {
    for (let i = 0; i < 2; i += 1) {
      keyboard.press("interact")
      keyboard.letGo("interact")
    }
    expect(controls.takeInput(null).interactPressed).toBe(true)
    expect(controls.takeInput(null).interactPressed).toBe(false)
  })

  it("puts a choice into the next input only", () => {
    controls.choose("noRoomTonight")
    expect(controls.takeInput(null)).toEqual({
      ...NO_INPUT,
      choice: "noRoomTonight",
    })
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("looks at every device again", () => {
    controls.update()
    expect(keyboard.calls).toEqual(["update"])
    expect(gamepad.calls).toEqual(["update"])
  })

  it("lets go of everything, a choice too", () => {
    controls.choose("noRoomTonight")
    controls.release()
    expect(keyboard.calls).toEqual(["release"])
    expect(gamepad.calls).toEqual(["release"])
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("disposes of every device", () => {
    controls.dispose()
    expect(keyboard.calls).toEqual(["dispose"])
    expect(gamepad.calls).toEqual(["dispose"])
  })

  describe("while the player is asked something", () => {
    const [first, second, third, last] = [
      ...(["offerRoom1", "offerMaster"] as const),
      ...(["letThemChoose", "noRoomTonight"] as const),
    ]
    const asked = () => controls.takeInput(told("needsRoom"))
    const tap = (action: Action, device = keyboard) => {
      device.press(action)
      device.letGo(action)
    }
    beforeEach(() => {
      asked()
    })

    it("has a cursor on the first choice, and otherwise none", () => {
      expect(controls.cursor()).toBe(first)
      controls.takeInput(told("willWait"))
      expect(controls.cursor()).toBeNull()
      asked()
      controls.takeInput(null)
      expect(controls.cursor()).toBeNull()
    })

    it("moves the cursor up and down, once for a press, going around", () => {
      keyboard.press("down")
      asked()
      expect(controls.cursor()).toBe(second)
      asked()
      expect(controls.cursor()).toBe(second)
      tap("up", gamepad)
      asked()
      expect(controls.cursor()).toBe(first)
      tap("up")
      asked()
      expect(controls.cursor()).toBe(last)
      tap("down")
      asked()
      expect(controls.cursor()).toBe(first)
    })

    it("picks the choice at the cursor, and uses the press up on it", () => {
      tap("down")
      asked()
      keyboard.press("interact")
      expect(asked()).toEqual({
        ...NO_INPUT,
        interactHeld: true,
        choice: second,
      })
      expect(asked()).toEqual({ ...NO_INPUT, interactHeld: true })
    })

    it.each<[Action[], string, string]>([
      [["interact", "down"], first, first],
      [["down", "interact"], second, second],
      [["down", "down", "interact"], third, third],
      [["down", "interact", "down", "interact"], second, second],
    ])("takes presses within a step in order: %j", (actions, picked, at) => {
      actions.forEach((action) => tap(action))
      expect(asked().choice).toBe(picked)
      expect(controls.cursor()).toBe(at)
      expect(asked()).toEqual(NO_INPUT)
    })

    it("moves once for each press within a step", () => {
      tap("down")
      tap("down")
      expect(asked()).toEqual(NO_INPUT)
      expect(controls.cursor()).toBe(third)
    })

    it("confirms the choice at the cursor, after what was pressed before", () => {
      controls.confirm()
      expect(asked().choice).toBe(first)
      tap("down")
      controls.confirm()
      tap("down")
      expect(asked()).toEqual({ ...NO_INPUT, choice: second })
      expect(controls.cursor()).toBe(second)
      expect(asked()).toEqual(NO_INPUT)
    })

    it("confirms nothing where there is no choice", () => {
      controls.takeInput(told("willWait"))
      controls.confirm()
      expect(controls.takeInput(told("willWait"))).toEqual(NO_INPUT)
    })

    it("lets the mouse come after what was pressed before it", () => {
      tap("down")
      controls.pointAt(first)
      tap("interact")
      expect(asked().choice).toBe(first)
      tap("interact")
      controls.choose(second)
      expect(asked().choice).toBe(first)
    })

    it("has the cursor on a choice that is clicked", () => {
      controls.choose(second)
      expect(controls.cursor()).toBe(second)
    })

    it("has it there too if the click came before the first step", () => {
      controls.takeInput(null)
      controls.choose(second)
      expect(asked().choice).toBe(second)
      expect(controls.cursor()).toBe(second)
    })

    it("starts from the first choice again when asked again", () => {
      tap("down")
      asked()
      controls.takeInput(null)
      asked()
      expect(controls.cursor()).toBe(first)
    })

    it("only goes over the choices that are there", () => {
      const some = { line: "needsRoom", choices: [second, last] } as const
      controls.takeInput(null)
      controls.takeInput(some)
      expect(controls.cursor()).toBe(second)
      for (const at of [last, second]) {
        tap("down")
        controls.takeInput(some)
        expect(controls.cursor()).toBe(at)
      }
      controls.pointAt(first)
      expect(controls.cursor()).toBe(second)
    })

    it("stays on a choice as others come and go, until that one goes", () => {
      const after = (choices: readonly ChoiceId[]) => {
        controls.takeInput({ line: "needsRoom", choices })
        return controls.cursor()
      }
      tap("down")
      expect(after([first, second])).toBe(second)
      expect(after([last, second])).toBe(second)
      expect(after([last, third])).toBe(last)
      expect(after([])).toBeNull()
    })

    it("doesn't pick with the press that opened the conversation", () => {
      controls.takeInput(null)
      keyboard.press("interact")
      expect(controls.takeInput(null).interactPressed).toBe(true)
      expect(asked()).toEqual({ ...NO_INPUT, interactHeld: true })
    })

    it("can be pointed at a choice, which is then at the cursor", () => {
      controls.pointAt(second)
      expect(controls.cursor()).toBe(second)
      tap("interact")
      expect(asked().choice).toBe(second)
    })

    it("can't be pointed at something that isn't a choice now", () => {
      controls.takeInput(told("willWait"))
      controls.pointAt(second)
      expect(controls.cursor()).toBeNull()
    })

    it("takes a click on a choice over a press at the cursor", () => {
      controls.choose(second)
      tap("interact")
      expect(asked()).toEqual({ ...NO_INPUT, choice: second })
      expect(asked()).toEqual(NO_INPUT)
    })

    it("tells when the cursor moves, until that is stopped", () => {
      const listener = vi.fn()
      const stop = controls.watchCursor(listener)
      asked()
      expect(listener).not.toHaveBeenCalled()
      tap("down")
      asked()
      expect(listener).toHaveBeenCalledTimes(1)
      controls.pointAt(second)
      expect(listener).toHaveBeenCalledTimes(1)
      controls.pointAt(first)
      expect(listener).toHaveBeenCalledTimes(2)
      stop()
      controls.takeInput(null)
      expect(listener).toHaveBeenCalledTimes(2)
    })
  })

  it("asks once to skip the scene with a click, unless all is let go", () => {
    controls.skipScene()
    expect(controls.takeInput(null)).toEqual({
      ...NO_INPUT,
      interactPressed: true,
    })
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
    controls.skipScene()
    controls.release()
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  describe("going on with a click", () => {
    const pressed = { ...NO_INPUT, interactPressed: true }

    it("presses interact once, on a line without choices", () => {
      controls.takeInput(told("willWait"))
      controls.goOn()
      expect(controls.takeInput(told("willWait"))).toEqual(pressed)
      expect(controls.takeInput(told("willWait"))).toEqual(NO_INPUT)
    })

    it("does nothing where it could talk again, open a door or pick", () => {
      controls.goOn()
      expect(controls.takeInput(null)).toEqual(NO_INPUT)
      controls.goOn()
      expect(controls.takeInput(told("needsRoom"))).toEqual(NO_INPUT)
      expect(controls.takeInput(told("willWait"))).toEqual(NO_INPUT)
    })

    it("doesn't count twice on a line that is slow to go away", () => {
      controls.takeInput(told("willWait"))
      controls.goOn()
      expect(controls.takeInput(told("willWait"))).toEqual(pressed)
      controls.goOn()
      expect(controls.takeInput(told("willWait"))).toEqual(NO_INPUT)
      // But it does if the line is still there after half a second.
      for (let i = 0; i < 10; i += 1) controls.takeInput(told("willWait"))
      controls.goOn()
      expect(controls.takeInput(told("willWait"))).toEqual(pressed)
      // And on the next line, or the same one another time.
      controls.takeInput(null)
      controls.goOn()
      expect(controls.takeInput(told("willWait"))).toEqual(pressed)
    })

    it("is forgotten when everything is let go", () => {
      controls.goOn()
      controls.release()
      expect(controls.takeInput(told("willWait"))).toEqual(NO_INPUT)
    })
  })
})
