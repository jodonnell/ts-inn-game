import { describe, expect, it } from "vitest"
import {
  createQualityWatch,
  isDrawnBySoftware,
  PLAINEST,
  QUALITY_STEPS,
} from "@/src/shared/render/quality"

const SMOOTH = 1000 / 60
const SLOW = 25

/**
 * Plays for so many seconds with frames that take as long as `frameMs` says for
 * the step they are drawn at. Returns every step that was used, in order.
 */
const createPlay = (screenRatio = 2) => {
  const watch = createQualityWatch()
  let now = 0
  let step = 0
  return (
    seconds: number,
    frameMs: (step: number) => number,
    room = "hallway",
  ) => {
    const steps = [step]
    const end = now + seconds * 1000
    while (now < end) {
      now += frameMs(step)
      step = watch.frame(now, room, screenRatio)
      if (step !== steps.at(-1)) steps.push(step)
    }
    return steps
  }
}

describe("the steps of quality", () => {
  // On a Retina screen it can't be told from 2, for a quarter less work.
  it("start with everything, and nearly as sharp as a Retina screen", () => {
    expect(QUALITY_STEPS[0]).toMatchObject({
      ratio: 1.75,
      shade: true,
      glow: true,
    })
    expect(QUALITY_STEPS[PLAINEST]).toMatchObject({
      ratio: 1,
      shade: false,
      glow: false,
    })
  })

  it("end with one that has none of what is slow without a card", () => {
    const plain = QUALITY_STEPS.map((step) => step.plain)
    expect(plain.indexOf(true)).toBe(PLAINEST)
  })

  it("only ever ask for less", () => {
    QUALITY_STEPS.slice(1).forEach((step, index) => {
      const before = QUALITY_STEPS[index]
      expect(step.ratio).toBeLessThanOrEqual(before.ratio)
      expect(Number(step.shade)).toBeLessThanOrEqual(Number(before.shade))
      expect(Number(step.glow)).toBeLessThanOrEqual(Number(before.glow))
    })
  })
})

describe("the watch on how fast frames come", () => {
  it("keeps everything while they come smoothly", () => {
    expect(createPlay()(120, () => SMOOTH)).toEqual([0])
  })

  it("steps down one at a time while they are slow, and settles", () => {
    const play = createPlay()
    const cost = (step: number) => (step < 2 ? SLOW : SMOOTH)
    expect(play(30, cost)).toEqual([0, 1, 2])
    expect(play(300, cost)).toEqual([2])
  })

  it("steps down if one frame in ten keeps coming late", () => {
    let count = 0
    const play = createPlay()
    const judder = (step: number) =>
      step === 0 && (count += 1) % 10 === 0 ? 2 * SMOOTH : SMOOTH
    expect(play(30, judder)).toEqual([0, 1])
  })

  it("takes less than 15 seconds to get to what is smooth", () => {
    const play = createPlay()
    expect(play(15, (step) => (step < 2 ? SLOW : SMOOTH)).at(-1)).toBe(2)
  })

  it("lets a hitch or a short busy spell pass", () => {
    const play = createPlay()
    for (let i = 0; i < 20; i += 1) {
      play(0.2, () => 200)
      play(5, () => SMOOTH)
      play(2, () => SLOW)
      play(6, () => SMOOTH)
    }
    expect(play(1, () => SMOOTH)).toEqual([0])
  })

  it("doesn't count the time a window was hidden, or started up in", () => {
    const play = createPlay()
    play(2, () => 60)
    for (let i = 0; i < 10; i += 1) {
      play(1, () => 5000)
      play(3, () => SMOOTH)
    }
    expect(play(1, () => SMOOTH)).toEqual([0])
  })

  it("passes over steps that look the same on a screen that isn't sharp", () => {
    const steps = createPlay(1)(120, (step) =>
      step === PLAINEST ? SMOOTH : SLOW,
    )
    const sharpOnly = steps.slice(1, -1).map((step) => QUALITY_STEPS[step])
    expect(steps.at(-1)).toBe(PLAINEST)
    expect(sharpOnly.every(({ shade }) => !shade)).toBe(true)
  })

  it("goes back to everything if even the plainest made no difference, and stays", () => {
    const play = createPlay()
    // As when a laptop saves its battery by drawing only 30 frames a second
    expect(play(120, () => 1000 / 30)).toEqual([0, 1, 2, PLAINEST, 0])
    expect(play(300, () => 1000 / 30)).toEqual([0])
  })

  it("keeps the plainest if only that helps, as screens round frames up", () => {
    const play = createPlay()
    // 30 ms and 20 ms are both two frames of a screen that shows 60 a second.
    const cost = (step: number) => (step < PLAINEST ? 2 * SMOOTH : SMOOTH)
    expect(play(60, cost)).toEqual([0, 1, 2, PLAINEST])
    expect(play(300, cost)).toEqual([PLAINEST])
  })

  it("keeps the plainest if it helps clearly, though it isn't smooth", () => {
    const play = createPlay()
    const cost = (step: number) => (step < PLAINEST ? 50 : 2 * SMOOTH)
    expect(play(60, cost).at(-1)).toBe(PLAINEST)
    expect(play(300, cost)).toEqual([PLAINEST])
  })

  it("tries one step better only when the room changes", () => {
    const play = createPlay()
    let isBusy = true
    const cost = (step: number) => (isBusy && step < 2 ? SLOW : SMOOTH)
    expect(play(30, cost).at(-1)).toBe(2)
    isBusy = false
    expect(play(120, cost)).toEqual([2])
    expect(play(120, cost, "room-3")).toEqual([2, 1])
    expect(play(120, cost, "hallway")).toEqual([1, 0])
  })

  it("tries less and less often if better is always too slow", () => {
    const play = createPlay()
    const cost = (step: number) => (step < 2 ? SLOW : SMOOTH)
    play(30, cost)
    let tries = 0
    for (let i = 0; i < 40; i += 1) {
      const steps = play(45, cost, i % 2 ? "hallway" : "room-3")
      if (steps.length > 1) tries += 1
    }
    expect(tries).toBeGreaterThan(0)
    expect(tries).toBeLessThan(7)
  })
})

describe("whether a browser draws without a graphics card", () => {
  it.each([
    [
      "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
      true,
    ],
    ["llvmpipe (LLVM 15.0.7, 256 bits)", true],
    ["ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)", true],
    [
      "ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)",
      false,
    ],
    ["Mali-G78", false],
    ["", false],
  ])("knows %s", (name, isSoftware) => {
    expect(isDrawnBySoftware(name)).toBe(isSoftware)
  })
})
