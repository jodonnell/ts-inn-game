import { globSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { canShare, ownTests, sharedTests } from "@/sharedTests"

describe("test files that share one copy of the game", () => {
  it("are those that only ask the rules", () => {
    expect(canShare(`import { expect, it } from "vitest"`)).toBe(true)
  })

  it("aren't those that change what others would find there", () => {
    expect(canShare(`vi.mock("@/src/sim/config")`)).toBe(false)
    expect(canShare(`vi.useFakeTimers()`)).toBe(false)
    expect(canShare(`globalThis.window = page`)).toBe(false)
    expect(canShare(`// @vitest-environment jsdom`)).toBe(false)
  })

  it("are found among those of the rules and the drawing, and nowhere else", () => {
    const found = sharedTests()
    expect(found.length).toBeGreaterThan(0)
    expect(found.every((file) => file.endsWith(".test.ts"))).toBe(true)
    expect(found.some((file) => file.startsWith("test/outside/"))).toBe(true)
    expect(found.some((file) => /\/(ui|session|save)\//.test(file))).toBe(false)
  })
  it("leave all others to run in a copy of their own", () => {
    const own = ownTests()
    expect(own.some((file) => file.endsWith(".test.tsx"))).toBe(true)
    expect(own.filter((file) => sharedTests().includes(file))).toEqual([])
    const all = new Set([...own, ...sharedTests()])
    expect(all).toContain("test/sharedTests.test.ts")
    expect(all.size).toBe(globSync("test/**/*.test.{ts,tsx}").length)
  })
})
