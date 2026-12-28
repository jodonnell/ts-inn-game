// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ARENAS } from "@/src/outside/combat/sim/yard/arena"
import { createGamepad } from "@/src/shared/session/gamepad"
import { createKeyboard } from "@/src/shared/session/keyboard"
import { createFightControls } from "@/src/outside/combat/session/fightControls"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { createToyControls } from "./toyControls"
import { quietYard } from "../sim/yard/play"

type Pad = { axes: number[]; buttons: { pressed: boolean; value: number }[] }
const padWith = (down: readonly number[], axes = [0, 0, 0, 0]): Pad => ({
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({
    pressed: down.includes(i),
    value: down.includes(i) ? 1 : 0,
  })),
})
const [A, B, X, LEFT_TRIGGER, RIGHT_TRIGGER] = [0, 1, 2, 6, 7]

let pads: (Pad | null)[]
let time: number
let yard = quietYard(["ann", "bob"])
let controls: ReturnType<typeof createToyControls>
let fight: ReturnType<typeof createFightControls>
/** Which way it is from the player to a place on the screen: here simply its x. */
const aimAt = ({ x }: Readonly<{ x: number }>) => x

const key = (type: "keydown" | "keyup", code: string) => {
  const event = new KeyboardEvent(type, {
    ...{ code, bubbles: true, cancelable: true },
  })
  window.dispatchEvent(event)
  return event
}
const mouse = (type: string, more: MouseEventInit = {}) => {
  const event = new MouseEvent(type, {
    ...{ bubbles: true, cancelable: true },
    ...more,
  })
  window.dispatchEvent(event)
  return event
}
const take = () => {
  fight.update()
  return fight.takeInput(null)
}
const took = () => take().fight!

beforeEach(() => {
  pads = [null]
  time = 0
  yard = quietYard(["ann", "bob"])
  const gamepads = () => pads
  const hasFocus = () => true
  controls = createToyControls([
    createKeyboard(),
    createGamepad({ gamepads, hasFocus }),
  ])
  fight = createFightControls(controls, {
    ...{ gamepads, hasFocus, now: () => time },
  })
})
afterEach(() => {
  fight.dispose()
  controls.dispose()
})

it("says nothing of a fight, and keeps no key or button, while there is none", () => {
  expect(key("keydown", "Space").defaultPrevented).toBe(false)
  expect(mouse("contextmenu").defaultPrevented).toBe(false)
  mouse("mousedown", { button: 0 })
  expect(take()).not.toHaveProperty("fight")
  const stop = fight.begin({
    aimAt,
    look: () => ({ arena: ARENAS.front, yard, id: "ann" }),
  })
  // What was done before is for nobody.
  expect(took()).toEqual({ aim: expect.any(Number) })
  stop()
  expect(take()).not.toHaveProperty("fight")
})

describe("in a fight", () => {
  beforeEach(
    () =>
      void fight.begin({
        aimAt,
        look: () => ({ arena: ARENAS.front, yard, id: "ann" }),
      }),
  )

  it("walks by the keys, and aims with the mouse", () => {
    key("keydown", "ArrowRight")
    mouse("mousemove", { clientX: 700 })
    expect(take()).toMatchObject({ moveX: 1, moveY: -1, fight: { aim: 700 } })
    expect(took()).not.toHaveProperty("way")
  })

  it("shoots for as long as the left button is held, and once for a quick click", () => {
    mouse("mousedown", { button: 0 })
    for (let i = 0; i < 9; i += 1) expect(took().shoots).toBe(true)
    mouse("mouseup", { button: 0 })
    expect(took().shoots).toBeUndefined()
    mouse("mousedown", { button: 0 })
    mouse("mouseup", { button: 0 })
    expect(took().shoots).toBe(true)
    // It isn't lost while the pistol isn't ready yet.
    const more = Array.from({ length: 6 }, () => took().shoots)
    expect(more[0]).toBe(true)
    expect(more.at(-1)).toBeUndefined()
  })

  it.each([
    [
      "the left button",
      () => void mouse("mousedown", { button: 0 }),
      () => void mouse("mouseup", { button: 0 }),
    ],
    [
      "the right trigger",
      () => void (pads = [padWith([RIGHT_TRIGGER])]),
      () => void (pads = [padWith([])]),
    ],
  ])("pulls the trigger once by %s, however long it is held", (_, down, up) => {
    for (let i = 0; i < 2; i += 1) {
      down()
      expect(took().fires).toBe(true)
      for (let j = 0; j < 9; j += 1) expect(took().fires).toBeUndefined()
      up()
      expect(took().fires).toBeUndefined()
    }
  })

  it.each([
    ["Space", () => void key("keydown", "Space")],
    ["the right button", () => void mouse("mousedown", { button: 2 })],
    ["B", () => void (pads = [padWith([B])])],
    ["the left trigger", () => void (pads = [padWith([LEFT_TRIGGER])])],
  ])("rolls once by %s, and starts again with it", (_, press) => {
    press()
    expect(took()).toMatchObject({ rolls: true, starts: true })
    expect(took()).not.toHaveProperty("rolls")
  })

  it("keeps the browser's menu and scrolling away", () => {
    expect(mouse("contextmenu").defaultPrevented).toBe(true)
    expect(key("keydown", "Space").defaultPrevented).toBe(true)
  })

  it("leaves a button on the screen to the mouse and the keys", () => {
    const button = document.createElement("button")
    document.body.append(button)
    button.dispatchEvent(
      new MouseEvent("mousedown", { button: 0, bubbles: true }),
    )
    button.dispatchEvent(
      new KeyboardEvent("keydown", { code: "Space", bubbles: true }),
    )
    expect(took()).toEqual({ aim: expect.any(Number) })
    button.remove()
  })

  it("reloads by R and X, which do nothing else", () => {
    key("keydown", "KeyR")
    expect(took().reloads).toBe(true)
    expect(took().reloads).toBeUndefined()
    pads = [padWith([X])]
    expect(take()).toMatchObject({
      ...{ interactHeld: false, fight: { reloads: true } },
    })
  })

  it.each([
    ["E", () => void key("keydown", "KeyE")],
    ["Enter", () => void key("keydown", "Enter")],
    ["A", () => void (pads = [padWith([A])])],
  ])("interacts by %s, held too, and never rolls by it", (_, press) => {
    press()
    const input = take()
    expect(input).toMatchObject({ interactPressed: true, interactHeld: true })
    // It starts the fight again too.
    expect(input.fight).toMatchObject({ starts: true })
    expect(input.fight).not.toHaveProperty("rolls")
    expect(take()).toMatchObject({ interactPressed: false, interactHeld: true })
  })

  it("walks and aims all round by the sticks, and shoots by the right trigger", () => {
    pads = [padWith([RIGHT_TRIGGER], [0, -0.8, 0.9, 0])]
    const { way, aim, shoots } = took()
    // Up the screen is north-west on the map, and right is north-east.
    expect(way).toBe((TURN * 5) / 8)
    expect(aim).toBe((TURN * 7) / 8)
    expect(shoots).toBe(true)
    pads = [padWith([], [0.1, 0.1, 0.1, 0])]
    expect(took()).toMatchObject({ aim })
    expect(took()).not.toHaveProperty("way")
  })

  it("aims where one walks if only the left stick is moved for a while", () => {
    pads = [padWith([], [1, 0, 0, 0])]
    time = 1000
    expect(took().aim).toBe((TURN * 7) / 8)
    expect(fight.aimsBy()).toBe("stick")
  })

  it("goes by whatever aimed last, without going to and fro between two at once", () => {
    const seen: string[] = []
    const both = (x: number) => {
      time += 16
      mouse("mousemove", { clientX: x })
      pads = [padWith([], [0, 0, 1, x / 1e4])]
      took()
      seen.push(fight.aimsBy())
    }
    for (let x = 100; x < 130; x += 1) both(x)
    expect(new Set(seen).size).toBe(1)
    pads = [padWith([])]
    time += 500
    mouse("mousemove", { clientX: 300 })
    expect(took().aim).toBe(300)
    expect(fight.aimsBy()).toBe("mouse")
    time += 500
    pads = [padWith([], [0, 0, 0, 1])]
    took()
    expect(fight.aimsBy()).toBe("stick")
  })

  it("changes what is in hand by the digits, Q and a gamepad, and bandages by F and the cross", () => {
    const [Y, LEFT_BUMPER, RIGHT_BUMPER] = [3, 4, 5]
    const [UP, DOWN, LEFT, RIGHT] = [12, 13, 14, 15]
    const pressing = (button: number) => () => void (pads = [padWith([button])])
    for (const [press, does] of [
      [() => key("keydown", "Digit1"), { draws: 1 }],
      [() => key("keydown", "Digit2"), { draws: 2 }],
      [() => key("keydown", "Digit3"), { draws: 3 }],
      [() => key("keydown", "KeyQ"), { swaps: true }],
      [pressing(Y), { swaps: true }],
      [pressing(LEFT_BUMPER), { turns: -1 }],
      [pressing(RIGHT_BUMPER), { turns: 1 }],
      [pressing(UP), { draws: 1 }],
      [pressing(LEFT), { draws: 2 }],
      [pressing(RIGHT), { draws: 3 }],
      [() => key("keydown", "KeyF"), { binds: true }],
      [pressing(DOWN), { binds: true }],
    ] as const) {
      press()
      expect(took()).toMatchObject(does)
      for (const what of Object.keys(does))
        expect(took()).not.toHaveProperty(what)
    }
  })

  it("doesn't walk by the cross, but goes on walking by the stick", () => {
    for (const button of [12, 13, 14, 15]) {
      pads = [padWith([button])]
      expect(take()).toMatchObject({ moveX: 0, moveY: 0 })
      expect(took()).not.toHaveProperty("way")
    }
    pads = [padWith([12], [1, 0, 0, 0])]
    expect(took().way).toBe((TURN * 7) / 8)
  })

  it("goes on by one for a turn of the wheel, either way, however many events it has", () => {
    const turn = (deltaY: number) =>
      window.dispatchEvent(new WheelEvent("wheel", { deltaY }))
    turn(9)
    expect(took().turns).toBe(1)
    time += 30
    turn(9)
    expect(took().turns).toBeUndefined()
    time += 500
    turn(-9)
    expect(took().turns).toBe(-1)
  })

  it("runs by Shift, or once the left stick was pressed until it is let go", () => {
    key("keydown", "KeyD")
    expect(take().runs).toBeUndefined()
    key("keydown", "ShiftLeft")
    expect(take().runs).toBe(true)
    key("keyup", "ShiftLeft")
    expect(take().runs).toBeUndefined()
    key("keyup", "KeyD")

    const STICK = 10
    pads = [padWith([STICK], [1, 0, 0, 0])]
    expect(take().runs).toBe(true)
    pads = [padWith([], [1, 0, 0, 0])]
    expect(take().runs).toBe(true)
    pads = [padWith([])]
    expect(take().runs).toBeUndefined()
    pads = [padWith([], [1, 0, 0, 0])]
    expect(take().runs).toBeUndefined()
  })

  it("tells what is held now without using up a press", () => {
    key("keydown", "Space")
    mouse("mousemove", { clientX: 5 })
    expect(fight.live().fight).toEqual({ aim: 5 })
    expect(took().rolls).toBe(true)
  })

  it("forgets all of it when a menu takes over", () => {
    key("keydown", "Space")
    mouse("mousedown", { button: 0 })
    pads = [padWith([A])]
    fight.release()
    expect(took()).toEqual({ aim: expect.any(Number) })
  })

  it("never goes faster", () => {
    key("keydown", "KeyF")
    fight.update()
    expect(controls.isFastForward!()).toBe(true)
    expect(fight.isFastForward!()).toBe(false)
  })
})

it("leaves the keys to a window over the fight while that is open", () => {
  const taken = vi.fn(() => ({ choice: "take 2", isWay: true }))
  fight.dispose()
  fight = createFightControls(controls, {
    ...{ gamepads: () => pads, hasFocus: () => true, now: () => time },
    opened: { update: () => {}, take: taken },
  })
  fight.begin({
    aimAt,
    look: () => ({ arena: ARENAS.front, yard, id: "ann" }),
  })
  key("keydown", "KeyD")
  for (const code of ["Digit2", "KeyQ"]) key("keydown", code)
  window.dispatchEvent(new WheelEvent("wheel", { deltaY: 9 }))
  const input = take()
  expect(input).toMatchObject({ moveX: 0, moveY: 0, choice: "take 2" })
  // They choose things there, and nothing to fight with.
  for (const what of ["draws", "swaps", "turns"])
    expect(input.fight).not.toHaveProperty(what)
})
