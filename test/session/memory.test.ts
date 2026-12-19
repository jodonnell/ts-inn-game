// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { isToken } from "@/src/net/rooms"
import { createMemory } from "@/src/session/memory"

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => void vi.restoreAllMocks())

it("keeps the player's name in this browser", () => {
  expect(createMemory().name()).toBe("")
  createMemory().keepName("  Ana\n")
  expect(createMemory().name()).toBe("Ana")
  localStorage.setItem("inn-game/name", "x".repeat(50))
  expect(createMemory().name()).toBe("x".repeat(20))
  // Nothing is left of a name that was taken out again.
  createMemory().keepName(" ")
  expect(localStorage).toHaveLength(0)
})

it("keeps a token for a room as long as the window is there", () => {
  const token = createMemory().tokenFor("ABC234")
  expect(isToken(token)).toBe(true)
  expect(createMemory().tokenFor("ABC234")).toBe(token)
  expect(localStorage).toHaveLength(0)
  const other = createMemory().tokenFor("XYZ789")
  expect(other).not.toBe(token)
  expect(createMemory().tokenFor("XYZ789")).toBe(other)
  // Only the last room's is of any use.
  expect(createMemory().tokenFor("ABC234")).not.toBe(token)
})

it.each(["", "{", "5", "null", '{"code":"ABC234","token":"x"}'])(
  "makes up a new token if what it kept is %j",
  (kept) => {
    sessionStorage.setItem("inn-game/room", kept)
    const token = createMemory().tokenFor("ABC234")
    expect(isToken(token)).toBe(true)
    expect(createMemory().tokenFor("ABC234")).toBe(token)
  },
)

it("does without where the browser keeps nothing", () => {
  const refuse = () => {
    throw new DOMException("No", "SecurityError")
  }
  vi.spyOn(window, "localStorage", "get").mockImplementation(refuse)
  vi.spyOn(window, "sessionStorage", "get").mockImplementation(refuse)
  const memory = createMemory()
  expect(memory.name()).toBe("")
  memory.keepName("Ana")
  expect(memory.name()).toBe("Ana")
  // For as long as the page is there, at least
  const token = memory.tokenFor("ABC234")
  expect(memory.tokenFor("ABC234")).toBe(token)
})
