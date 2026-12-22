import { describe, expect, it } from "vitest"
import { openingAt } from "@/src/render/opening"
import { CONFIG } from "@/src/sim/config"
import {
  SCENE_PARTS,
  sceneAt,
  sceneTexts,
  type ScenePart,
} from "@/src/sim/scene"

const { stepsPerSecond } = CONFIG
const LENGTH = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
const inScene = (step: number, alpha = 0) =>
  openingAt({ step, playFrom: null }, alpha)
const inPlay = (playFrom: number, seconds: number) =>
  openingAt({ step: playFrom, playFrom }, seconds * stepsPerSecond)

/** Every step of the scene in some of its parts. */
const stepsIn = (...parts: ScenePart[]) =>
  Array.from({ length: LENGTH }, (_, step) => step).filter((step) =>
    parts.includes(sceneAt({ step, playFrom: null })!.part),
  )

describe("the picture in the opening scene", () => {
  it("is quite black until the manager is seen in bed", () => {
    for (const step of stepsIn("bell", "thunder", "moreBells")) {
      expect(inScene(step).seen).toBe(0)
      expect(inScene(step, 0.999).seen).toBe(0)
    }
  })

  it("comes up gently in about a second, and stays", () => {
    const [first, ...rest] = stepsIn("dark")
    expect(inScene(first).seen).toBe(0)
    expect(inScene(first + 0.5 * stepsPerSecond).seen).toBeCloseTo(0.5)
    expect(inScene(first + 1.1 * stepsPerSecond).seen).toBe(1)
    const steps = [first, ...rest].map((step) => inScene(step).seen)
    steps.slice(1).forEach((seen, i) => {
      expect(seen).toBeGreaterThanOrEqual(steps[i])
      expect(seen - steps[i]).toBeLessThan(0.1)
    })
    for (const step of stepsIn(...SCENE_PARTS.slice(4))) {
      expect(inScene(step).seen).toBe(1)
    }
  })

  it("has the lamps off until they get up, and then on in about a second", () => {
    for (const step of stepsIn(...SCENE_PARTS.slice(0, -1))) {
      expect(inScene(step).lit).toBe(0)
    }
    const [first] = stepsIn("getUp")
    expect(inScene(first).lit).toBe(0)
    expect(inScene(first + 0.5 * stepsPerSecond).lit).toBeCloseTo(0.5)
    expect(inScene(first + 1.1 * stepsPerSecond).lit).toBe(1)
  })
})

describe("the phone in the opening scene", () => {
  const [first] = sceneTexts()
  const last = LENGTH - CONFIG.scene.steps.getUp - 1

  it("lights up with the first text, and goes dark as they get up", () => {
    for (const step of [0, 130, first - 1, first]) {
      expect(inScene(step).phone).toBe(0)
    }
    for (const step of [first + 5, last]) {
      expect(inScene(step).phone).toBe(1)
    }
    const [up] = stepsIn("getUp")
    expect(inScene(up).phone).toBe(1)
    expect(inScene(up + 3).phone).toBeLessThan(1)
    expect(inScene(up + 3).phone).toBeGreaterThan(0)
    expect(inScene(up + 10).phone).toBe(0)
  })

  it("goes dark when the scene is cut, and stays so in play", () => {
    const levels = [0, 0.1, 0.2, 0.34].map(
      (seconds) => inPlay(last, seconds).phone,
    )
    expect(levels[0]).toBe(1)
    expect(levels).toEqual([...levels].sort((one, other) => other - one))
    expect(levels.at(-1)).toBe(0)
    expect(inPlay(0, 0).phone).toBe(0)
    expect(inPlay(first - 20, 0.1).phone).toBe(0)
  })
})

describe("the picture as play begins", () => {
  it("is all there at once after the whole scene, or without one", () => {
    expect(inPlay(LENGTH, 0)).toMatchObject({ seen: 1, lit: 1 })
    expect(inPlay(0, 0)).toEqual({ seen: 1, lit: 1, left: 0, phone: 0 })
  })

  it("goes on from wherever the scene was cut, in a third of a second", () => {
    for (const cut of [1, 60, 125, 160, 250, LENGTH - 18]) {
      const before = inScene(cut - 1, 1)
      expect(inPlay(cut, 0)).toEqual(before)
      expect(before.left).toBe(1)
      const pictures = Array.from({ length: 31 }, (_, i) => inPlay(cut, i / 60))
      for (const part of ["seen", "lit"] as const) {
        pictures.slice(1).forEach((picture, i) => {
          const change = picture[part] - pictures[i][part]
          expect(change).toBeGreaterThanOrEqual(0)
          expect(change).toBeLessThan(0.15)
        })
      }
      expect(pictures[8].left).toBeGreaterThan(0.2)
      expect(inPlay(cut, 0.34)).toEqual({ seen: 1, lit: 1, left: 0, phone: 0 })
    }
  })
})
