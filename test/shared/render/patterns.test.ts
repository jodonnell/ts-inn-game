import { afterEach, describe, expect, it, vi } from "vitest"
import {
  paintPatterns,
  PATTERNS,
  SIZE,
  type Pattern,
} from "@/src/shared/render/patterns"

const { width, height } = SIZE
const pixels = paintPatterns()

/** Red, green, blue and gloss of a pixel, which goes on past every edge. */
const pixelAt = (name: Pattern, x: number, y: number) => {
  const layer = PATTERNS.indexOf(name) * height
  const at = ((layer + (y % height)) * width + (x % width)) * 4
  return pixels.subarray(at, at + 4)
}

/** The most that pixels differ from the next one, in this column or row. */
const mostBetween = (name: Pattern, at: number, way: "x" | "y") => {
  let most = 0
  for (let i = 0; i < (way === "x" ? height : width); i += 1) {
    const [here, next] =
      way === "x"
        ? [pixelAt(name, at, i), pixelAt(name, at + 1, i)]
        : [pixelAt(name, i, at), pixelAt(name, i, at + 1)]
    for (let part = 0; part < 4; part += 1) {
      most = Math.max(most, Math.abs(here[part] - next[part]))
    }
  }
  return most
}

describe("the patterns of floors and walls", () => {
  it("are all painted, with the plain one white", () => {
    expect(pixels).toHaveLength(width * height * 4 * PATTERNS.length)
    for (const name of PATTERNS) {
      const seen = new Set<number>()
      for (let x = 0; x < width; x += 7) {
        for (let y = 0; y < height; y += 7) seen.add(pixelAt(name, x, y)[1])
      }
      if (name === "plain") expect([...seen]).toEqual([255])
      else expect(seen.size).toBeGreaterThan(10)
    }
  })

  it.each(PATTERNS)("repeat %s with no edge to be seen", (name) => {
    for (const way of ["x", "y"] as const) {
      const last = (way === "x" ? width : height) - 1
      let inside = 0
      for (let at = 0; at < last; at += 1) {
        inside = Math.max(inside, mostBetween(name, at, way))
      }
      expect(mostBetween(name, last, way)).toBeLessThanOrEqual(inside)
    }
  })

  it("have plaster that is nearly even, with no line to be seen", () => {
    const light = Array.from({ length: width }, (_, x) =>
      pixelAt("plaster", x, 100),
    ).map(([red]) => red)
    expect(Math.max(...light) - Math.min(...light)).toBeLessThan(50)
    expect(mostBetween("plaster", 100, "x")).toBeLessThan(16)
    expect(mostBetween("plaster", 100, "y")).toBeLessThan(16)
  })
})

it("has white floor tiles with small olive ones, and none of blue", () => {
  const tints = new Set<string>()
  for (let x = 0; x < width; x += 3) {
    for (let y = 0; y < height; y += 3) {
      const [r, g, b] = pixelAt("tiles", x, y)
      if (b > 1.1 * r) tints.add("blue")
      if (r > 1.5 * b && g > 1.5 * b) tints.add("olive")
      if (Math.min(r, g, b) > 200) tints.add("white")
    }
  }
  expect([...tints].toSorted()).toEqual(["olive", "white"])
})

describe("painting them ahead", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.resetModules()
  })
  /** As a page has them that has just been opened. */
  const unpainted = () => {
    vi.resetModules()
    vi.useFakeTimers()
    return import("@/src/shared/render/patterns")
  }

  it("goes in short pieces, and gives the same pictures", async () => {
    const fresh = await unpainted()
    fresh.paintAhead()
    let pieces = 0
    for (; vi.getTimerCount() > 0; pieces += 1) vi.runOnlyPendingTimers()
    expect(pieces).toBeGreaterThan(5)
    expect(Buffer.compare(fresh.paintPatterns(), pixels)).toBe(0)
  })

  it("tells whoever needs them sooner over and over that it goes on", async () => {
    const fresh = await unpainted()
    const goesOn = vi.fn()
    fresh.paintPatterns(goesOn)
    const { length } = goesOn.mock.calls
    expect(length).toBeGreaterThan(PATTERNS.length)
    fresh.paintPatterns(goesOn)
    expect(goesOn).toHaveBeenCalledTimes(length)
  })

  it("leaves the rest to whoever needs them sooner", async () => {
    const fresh = await unpainted()
    fresh.paintAhead()
    vi.runOnlyPendingTimers()
    vi.runOnlyPendingTimers()
    expect(Buffer.compare(fresh.paintPatterns(), pixels)).toBe(0)
    vi.runOnlyPendingTimers()
    expect(vi.getTimerCount()).toBe(0)
  })
})
