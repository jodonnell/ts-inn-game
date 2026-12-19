// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createLoop, type Loop } from "@/src/session/loop"
import { fakeFrames, setVisibility } from "./fakeFrames"

const STEP_MS = 50

let frames: ReturnType<typeof fakeFrames>
let loop: Loop
const onRun = vi.fn()
const onFrame = vi.fn()
const step = vi.fn()
beforeEach(() => {
  frames = fakeFrames()
  loop = createLoop({ onRun, onFrame, step, ...frames.options })
})
afterEach(() => {
  loop.stop()
  setVisibility("visible")
})

it("runs fixed steps, looking in every frame", () => {
  loop.start()
  expect(onRun).toHaveBeenCalledOnce()
  frames.pass(STEP_MS * 0.6)
  expect(step).not.toHaveBeenCalled()
  frames.pass(STEP_MS * 0.6)
  expect(step).toHaveBeenCalledOnce()
  expect(onFrame).toHaveBeenCalledTimes(2)
  expect(loop.alpha()).toBeCloseTo(0.2)
})

it("stops while the page is hidden, and for good when told to", () => {
  loop.start()
  setVisibility("hidden")
  frames.pass(STEP_MS * 3)
  loop.advance()
  expect(step).not.toHaveBeenCalled()

  setVisibility("visible")
  expect(onRun).toHaveBeenCalledTimes(2)
  frames.pass(STEP_MS)
  expect(step).toHaveBeenCalledOnce()

  loop.stop()
  frames.pass(STEP_MS * 3)
  expect(step).toHaveBeenCalledOnce()
})

describe("a loop that others wait for", () => {
  beforeEach(() => {
    loop = createLoop({
      ...{ onRun, onFrame, step, keepsGoing: true },
      ...frames.options,
    })
  })

  it("keeps its pace while the page is hidden", () => {
    setVisibility("hidden")
    loop.start()
    frames.passUnseen(STEP_MS * 20.5)
    expect(step).toHaveBeenCalledTimes(20)
    setVisibility("visible")
    frames.passUnseen(STEP_MS * 20)
    expect(step).toHaveBeenCalledTimes(40)
    expect(onRun).toHaveBeenCalledOnce()
    expect(frames.timers()).toBe(1)
  })

  it("wakes up for each step, and not in between", () => {
    loop.start()
    frames.passUnseen(STEP_MS * 20)
    expect(onFrame).toHaveBeenCalledTimes(20)
  })

  it("has every frame that is drawn up to date", () => {
    loop.start()
    for (let i = 0; i < 10; i += 1) {
      frames.pass(STEP_MS * 0.4)
      loop.advance()
      expect(loop.alpha()).toBeCloseTo((0.4 * (i + 1)) % 1)
    }
    expect(step).toHaveBeenCalledTimes(4)
  })

  it("doesn't catch up on all of a long stall", () => {
    loop.start()
    frames.pass(STEP_MS * 1000)
    expect(step).toHaveBeenCalledTimes(5)
    frames.passUnseen(STEP_MS)
    expect(step).toHaveBeenCalledTimes(6)
  })

  it("leaves nothing running once stopped", () => {
    loop.start()
    loop.stop()
    setVisibility("hidden")
    setVisibility("visible")
    expect(frames.timers()).toBe(0)
    frames.passUnseen(STEP_MS * 3)
    expect(step).not.toHaveBeenCalled()
  })
})
