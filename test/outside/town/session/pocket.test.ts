// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { ARENAS } from "@/src/outside/combat/sim/yard/arena"
import { createGamepad } from "@/src/shared/session/gamepad"
import { createKeyboard } from "@/src/shared/session/keyboard"
import { createStreetControls } from "@/src/outside/town/session/streetControls"
import type { Night } from "@/src/outside/town/sim/state"
import { createToyControls } from "../../combat/session/toyControls"
import { quietYard } from "../../combat/sim/yard/play"

type Pad = { axes: number[]; buttons: { pressed: boolean }[] }
const padWith = (down: readonly number[], axes = [0, 0, 0, 0]): Pad => ({
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({
    pressed: down.includes(i),
  })),
})
const [A, B, Y, UP, DOWN, LEFT] = [0, 1, 3, 12, 13, 14]

const yard = quietYard(["ann"])
const open: Pick<
  Night,
  "lies" | "uncovered" | "packs" | "searches" | "places"
> = {
  lies: { crate: ["wood", null, "medicine", "money"] },
  uncovered: { crate: { shown: 3, took: 0 } },
  packs: { ann: ["tins", "flour"] },
  searches: { ann: { spot: "crate", since: 0 } },
  places: 8,
}

let night: typeof open
let pads: Pad[]
let controls: ReturnType<typeof createToyControls>
let fight: ReturnType<typeof createStreetControls>
const key = (code: string, repeat = false) => {
  for (const type of repeat ? ["keydown"] : ["keydown", "keyup"])
    window.dispatchEvent(
      new KeyboardEvent(type, {
        code,
        repeat,
        bubbles: true,
        cancelable: true,
      }),
    )
}
const take = () => {
  fight.update()
  return fight.takeInput(null)
}
const press = (button: number) => {
  pads = [padWith([button])]
  const input = take()
  pads = [padWith([])]
  take()
  return input
}

beforeEach(() => {
  night = open
  pads = [padWith([])]
  const pad = { gamepads: () => pads, hasFocus: () => true }
  controls = createToyControls([createKeyboard(), createGamepad(pad)])
  fight = createStreetControls(controls, pad)
  fight.begin({
    aimAt: () => null,
    look: () => ({
      arena: ARENAS.front,
      yard,
      id: "ann",
      night: night as Night,
    }),
  })
  take()
})
afterEach(() => {
  fight.dispose()
  controls.dispose()
})

describe("while one looks into something", () => {
  it("takes one by its number, and all by one key", () => {
    key("Digit3")
    expect(take().choice).toBe("take 2")
    expect(take().choice).toBeNull()
    key("KeyF")
    expect(take().choice).toBe("all")
  })

  it("has a mark that arrows move, past empty places, and E takes what is there", () => {
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 0 })
    key("ArrowDown")
    const input = take()
    expect(input).toMatchObject({ moveX: 0, moveY: 0 })
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 2 })
    key("KeyE")
    expect(take()).toMatchObject({ choice: "take 2", interactPressed: false })
  })

  it("gives back out of the backpack, on the other side", () => {
    key("ArrowRight")
    take()
    key("ArrowDown")
    take()
    expect(fight.pocket.mark()).toEqual({ side: "pack", i: 1 })
    key("Enter")
    expect(take()).toMatchObject({ choice: "drop 1", fight: {} })
    expect(take().fight).not.toHaveProperty("rolls")
  })

  it("is done with a gamepad too", () => {
    press(DOWN)
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 2 })
    const input = press(A)
    expect(input.choice).toBe("take 2")
    expect(input.fight).not.toHaveProperty("rolls")
    const all = press(Y)
    expect(all.choice).toBe("all")
    // Elsewhere it changes weapons.
    expect(all.fight).not.toHaveProperty("swaps")
    press(UP)
    expect(press(LEFT)).toMatchObject({ moveX: 0, moveY: 0 })
    expect(press(B).choice).toBe("leave")
  })

  it("is left by Escape, and by walking", () => {
    key("Escape")
    expect(take().choice).toBe("leave")
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD" }))
    expect(take()).toMatchObject({ moveX: 1 })
  })

  it("takes a click", () => {
    fight.pocket.choose("take 0")
    expect(take().choice).toBe("take 0")
  })

  it("isn't taken out of by who still holds E from opening it", () => {
    key("KeyE", true)
    expect(take().choice).toBeNull()
  })

  it("has the mark on something that is there", () => {
    key("ArrowDown")
    take()
    night = { ...open, lies: { crate: ["wood", null, null, "money"] } }
    take()
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 0 })
    night = { ...night, lies: { crate: [null, null, null, "money"] } }
    take()
    expect(fight.pocket.mark()).toBeNull()
  })
})

it("leaves all keys as they are while nothing is open", () => {
  night = { ...open, searches: {} }
  key("ArrowRight")
  key("KeyF")
  expect(take()).toMatchObject({ moveX: 1, choice: null })
  key("KeyE")
  expect(take()).toMatchObject({ interactPressed: true, choice: null })
  expect(fight.pocket.mark()).toBeNull()
})
