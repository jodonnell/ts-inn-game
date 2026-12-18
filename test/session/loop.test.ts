// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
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
