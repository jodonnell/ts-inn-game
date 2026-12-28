import { beforeEach, describe, expect, it } from "vitest"
import type { InputDevice } from "@/src/shared/session/devices"
import { createGamepad } from "@/src/shared/session/gamepad"

const A = 0

type FakePad = { axes: number[]; buttons: { pressed: boolean }[] }

const padWith = (
  buttons: readonly number[],
  axes: readonly number[] = [0, 0],
): FakePad => ({
  axes: [...axes],
  buttons: Array.from({ length: 17 }, (_, index) => ({
    pressed: buttons.includes(index),
  })),
})

describe("the gamepad", () => {
  let pads: (FakePad | null)[]
  let hasFocus: boolean
  let gamepad: InputDevice
  beforeEach(() => {
    pads = [null]
    hasFocus = true
    gamepad = createGamepad({
      gamepads: () => pads,
      hasFocus: () => hasFocus,
    })
  })

  const see = (...next: (FakePad | null)[]) => {
    pads = next
    gamepad.update?.()
  }
  const held = () => [...gamepad.held()]
  const pressed = () => [...gamepad.takePressed()]

  it.each([
    ["the A button", padWith([A]), ["interact"]],
    ["the B button", padWith([1]), ["back", "rightWithYou"]],
    ["the Y button", padWith([3]), ["fastForward"]],
    ["the left bumper", padWith([4]), ["zoomOut"]],
    ["the right bumper", padWith([5]), ["zoomIn"]],
    ["the right stick pressed", padWith([11]), ["zoomUsual"]],
    ["the right trigger", padWith([7]), ["run"]],
    ["the Start button", padWith([9]), ["menu"]],
    ["up on the pad", padWith([12]), ["answerUp"]],
    ["down on the pad", padWith([13]), ["answerDown"]],
    ["left on the pad", padWith([14]), ["left"]],
    ["right on the pad", padWith([15]), ["right"]],
    ["the stick up", padWith([], [0, -0.5]), ["up"]],
    ["the stick down", padWith([], [0, 0.5]), ["down"]],
    ["the stick left", padWith([], [-0.5, 0]), ["left"]],
    ["the stick right", padWith([], [0.5, 0]), ["right"]],
    ["the stick between two ways", padWith([], [0.7, -0.7]), ["up", "right"]],
    ["the stick at rest", padWith([], [0.2, -0.49]), []],
    ["other buttons", padWith([2, 8]), []],
  ])("reads %s", (_, pad, actions) => {
    see(null, pad)
    expect(held().toSorted()).toEqual(actions.toSorted())
    see(null, padWith([]))
    expect(held()).toEqual([])
  })

  it("runs once the left stick was pressed, until that is let go", () => {
    const STICK = 10
    see(padWith([STICK], [1, 0]))
    expect(held()).toContain("run")
    see(padWith([], [1, 0]))
    expect(held()).toContain("run")
    see(padWith([]))
    expect(held()).toEqual([])
    see(padWith([], [1, 0]))
    expect(held()).toEqual(["right"])
  })

  it("works from any gamepad", () => {
    see(padWith([12]), null, padWith([A]))
    expect(held()).toEqual(["answerUp", "interact"])
  })

  it("hands out a press once, even if it is already over", () => {
    see(padWith([A]))
    see(padWith([]))
    expect(held()).toEqual([])
    expect(pressed()).toEqual(["interact"])
    expect(pressed()).toEqual([])
  })

  it("hands out every press in the order they went down, with repeats", () => {
    for (const button of [A, 13, 13, A]) {
      see(padWith([button]))
      see(padWith([]))
    }
    expect(pressed()).toEqual([
      ...["interact", "answerDown", "answerDown", "interact"],
    ])
    expect(pressed()).toEqual([])
  })

  it("doesn't take holding on for another press", () => {
    see(padWith([A]))
    pressed()
    see(padWith([A]))
    expect(held()).toEqual(["interact"])
    expect(pressed()).toEqual([])
  })

  it("lets go of everything when asked, until it goes down anew", () => {
    see(padWith([A, 12]))
    gamepad.release()
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])
    see(padWith([A, 12]))
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])

    see(padWith([12]))
    see(padWith([A, 12]))
    expect(held()).toEqual(["interact"])
    expect(pressed()).toEqual(["interact"])
  })

  it("also lets go of what went down since it last looked", () => {
    pads = [padWith([A])]
    gamepad.release()
    gamepad.update?.()
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])
  })

  it("lets go of everything while the window doesn't have focus", () => {
    see(padWith([12]))
    hasFocus = false
    see(padWith([A, 12]))
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])

    hasFocus = true
    see(padWith([A, 12]))
    expect(held()).toEqual([])
    see(padWith([]))
    see(padWith([A]))
    expect(pressed()).toEqual(["interact"])
  })

  it("lets go when the gamepad is unplugged", () => {
    see(padWith([12]))
    see(null)
    expect(held()).toEqual([])
  })

  it("lets go of everything once disposed", () => {
    see(padWith([A]))
    gamepad.dispose()
    expect(held()).toEqual([])
    expect(pressed()).toEqual([])
  })
})
