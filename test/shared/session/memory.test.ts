// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { isToken } from "@/src/shared/net/rooms"
import { createMemory } from "@/src/shared/session/memory"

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

it("hands a token on to the next window, as this one closes", () => {
  const token = createMemory().tokenFor("ABC234")
  // Another one, which is open beside it, is somebody else.
  const beside = () => {
    sessionStorage.clear()
    return createMemory().tokenFor("ABC234")
  }
  expect(beside()).not.toBe(token)

  const closing = createMemory()
  const own = closing.tokenFor("ABC234")
  closing.handOn()
  expect(beside()).toBe(own)
  // It is there for one window, and for this room.
  expect(localStorage).toHaveLength(0)
  expect(beside()).not.toBe(own)
  const other = createMemory()
  const last = other.tokenFor("XYZ789")
  other.handOn()
  expect(beside()).not.toBe(last)
  expect(localStorage).toHaveLength(0)
})

it("takes what was handed on once its own token has been refused", () => {
  const closing = createMemory()
  const token = closing.tokenFor("ABC234")
  const old = sessionStorage.getItem("inn-game/room")!
  sessionStorage.clear()
  const beside = createMemory()
  const refused = beside.tokenFor("ABC234")
  beside.dropToken()
  // It has nothing to hand on, and takes nothing away.
  sessionStorage.setItem("inn-game/room", old)
  closing.handOn()
  sessionStorage.clear()
  beside.handOn()
  expect(beside.tokenFor("ABC234")).toBe(token)
  expect(refused).not.toBe(token)
})

it("leaves nothing for others once its own window has reloaded", () => {
  const before = createMemory()
  const token = before.tokenFor("ABC234")
  before.handOn()
  expect(createMemory().tokenFor("ABC234")).toBe(token)
  expect(localStorage).toHaveLength(0)
  // Nor when there was no room
  sessionStorage.clear()
  createMemory().handOn()
  expect(localStorage).toHaveLength(0)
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

it("knows in every window of the browser which room it hosts", () => {
  const memory = createMemory()
  expect(memory.isHostedHere("ABC234")).toBe(false)
  memory.keepHosted("ABC234")
  expect(createMemory().isHostedHere("ABC234")).toBe(true)
  // Each room has a code of its own, so an old one means nothing.
  expect(createMemory().isHostedHere("XYZ789")).toBe(false)
})

it("remembers how loud the music is to be, which is on until somebody says so", () => {
  expect(createMemory().music()).toBe("on")
  createMemory().keepMusic("off")
  expect(createMemory().music()).toBe("off")
  localStorage.setItem("inn-game/music", "deafening")
  expect(createMemory().music()).toBe("on")
})
