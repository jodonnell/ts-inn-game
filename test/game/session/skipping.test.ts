// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { fireEvent } from "@testing-library/react"
import { createSkipping, HOLDS } from "@/src/game/session/skipping"
import { gameRules } from "@/src/game/session/rules"
import { SKIP_OPENING } from "@/src/game/sim/opening"
import { NO_INPUT } from "@/src/shared/sim/input"

/* The key that is held to skip the opening, and the button of a gamepad. */

const given = { ...NO_INPUT, moveX: 1 as const }
const base = {
  update: () => {},
  takeInput: () => given,
  release: () => {},
  isFastForward: () => true,
}

describe("holding a key to skip the opening", () => {
  let dispose = () => {}
  afterEach(() => dispose())

  const start = () => {
    const pad = { buttons: Array.from({ length: 17 }, () => false) }
    const skipping = createSkipping(base, {
      gamepads: () => [
        { buttons: pad.buttons.map((pressed) => ({ pressed })) },
      ],
    })
    dispose = skipping.dispose
    const steps = (many: number) => {
      const all = Array.from({ length: many }, () => {
        skipping.update()
        return skipping.takeInput(null)
      })
      return all.filter(({ choice }) => choice === SKIP_OPENING).length
    }
    return { skipping, pad, steps }
  }
  const hold = () => fireEvent.keyDown(window, { code: "KeyX" })
  const letGo = () => fireEvent.keyUp(window, { code: "KeyX" })

  it("asks once, after it was held for long enough", () => {
    const { skipping, steps } = start()
    skipping.offer(() => true)
    hold()
    expect(steps(HOLDS - 1)).toBe(0)
    expect(skipping.share()).toBeGreaterThan(0.5)
    expect(steps(3 * HOLDS)).toBe(1)
  })

  it("begins anew once it was let go of", () => {
    const { skipping, steps } = start()
    skipping.offer(() => true)
    hold()
    steps(HOLDS - 1)
    letGo()
    expect(steps(1)).toBe(0)
    expect(skipping.share()).toBe(0)
    hold()
    expect(steps(HOLDS - 1)).toBe(0)
    expect(steps(1)).toBe(1)
  })

  it("goes by a gamepad too", () => {
    const { skipping, pad, steps } = start()
    skipping.offer(() => true)
    pad.buttons[3] = true
    expect(steps(2 * HOLDS)).toBe(1)
  })

  it("does nothing where there is nothing to skip", () => {
    const { skipping, steps } = start()
    hold()
    expect(steps(2 * HOLDS)).toBe(0)
    const end = skipping.offer(() => false)
    expect(steps(2 * HOLDS)).toBe(0)
    end()
    expect(skipping.share()).toBe(0)
  })

  it("doesn't fast-forward by what skips, until that was let go of", () => {
    const { skipping, pad, steps } = start()
    let isThere = true
    skipping.offer(() => isThere)
    expect(skipping.isFastForward?.()).toBe(true)
    pad.buttons[3] = true
    expect(skipping.isFastForward?.()).toBe(false)
    expect(steps(HOLDS)).toBe(1)
    isThere = false
    steps(1)
    expect(skipping.isFastForward?.()).toBe(false)
    pad.buttons[3] = false
    steps(1)
    pad.buttons[3] = true
    steps(1)
    expect(skipping.isFastForward?.()).toBe(true)
  })

  it("can be asked how fast to go while it is asked what there is to skip", () => {
    const { skipping, pad, steps } = start()
    // As the frame of a game is, which asks for its speed.
    skipping.offer(() => skipping.isFastForward?.() !== undefined)
    pad.buttons[3] = true
    expect(skipping.isFastForward?.()).toBe(false)
    expect(steps(HOLDS)).toBe(1)
  })

  it("leaves all else as it is", () => {
    const { skipping } = start()
    skipping.offer(() => true)
    hold()
    expect(skipping.takeInput(null)).toEqual(given)
  })
})

it("is something that a friend's window may choose", () => {
  expect(gameRules.isChoice(SKIP_OPENING)).toBe(true)
})
