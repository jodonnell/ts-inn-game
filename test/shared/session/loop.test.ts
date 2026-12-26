// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createLoop, type Loop } from "@/src/shared/session/loop"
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

describe("in a browser, which draws a little after a frame is due", () => {
  let time: number
  let due: number
  beforeEach(() => {
    time = due = 1000
    vi.spyOn(performance, "now").mockImplementation(() => time)
    Object.defineProperty(document, "timeline", {
      value: {
        get currentTime() {
          return due
        },
      },
      configurable: true,
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, "timeline")
  })

  /** How far it is in steps in each frame, of which some are drawn late. */
  const drawnOver = (loop: Loop, beforeDrawing: () => void) =>
    [0, 4, 1, 9, 0, 6, 2, 8].map((late, index) => {
      due = 1000 + (index + 1) * STEP_MS * 0.3
      time = due + late
      beforeDrawing()
      loop.advance()
      return step.mock.calls.length + loop.alpha()
    })
  const evenly = Array.from({ length: 8 }, (_, index) => (index + 1) * 0.3)

  it("goes on evenly from frame to frame, however late each is drawn", () => {
    const { scheduleFrame } = frames.options
    loop = createLoop({ onRun, onFrame, step, scheduleFrame })
    loop.start()
    drawnOver(loop, () => {}).forEach((at, index) =>
      expect(at).toBeCloseTo(evenly[index]),
    )
  })

  it.each([
    ["long ago, as in a page that has not drawn for a while", -60_000],
    ["still to come, as by another clock", 60_000],
  ])("goes by the time itself if a frame was due %s", (_, off) => {
    const { scheduleFrame } = frames.options
    loop = createLoop({ onRun, onFrame, step, scheduleFrame })
    loop.start()
    time += STEP_MS * 1.5
    due = time + off
    loop.advance()
    expect(step).toHaveBeenCalledOnce()
    expect(loop.alpha()).toBeCloseTo(0.5)
  })

  it("counts no time twice where a timer wakes it before a frame", () => {
    let wake = () => {}
    const scheduleTimer = (callback: () => void) => {
      wake = callback
      return () => {}
    }
    const options = { onRun, onFrame, step, scheduleTimer }
    loop = createLoop({ ...options, keepsGoing: true })
    loop.start()
    const drawn = drawnOver(loop, () => wake())
    // A step that has begun by then is drawn from its start, and never undone.
    drawn.forEach((at, index) => {
      expect(at).toBeGreaterThan(evenly[index] - 0.001)
      expect(at - evenly[index]).toBeLessThan(9 / STEP_MS)
    })
    expect(drawn.at(-1)).toBeCloseTo(evenly.at(-1)!)
  })
})
