import { describe, expect, it } from "vitest"
import { createCode, peerIdOf, readCode } from "@/src/shared/net/rooms"

describe("a room code", () => {
  it("is six characters, none of which look alike", () => {
    for (let i = 0; i < 200; i += 1)
      expect(createCode()).toMatch(/^[A-HJKMNP-Z2-9]{6}$/)
  })

  it("is as likely to hold any of them", () => {
    let calls = 0
    const code = createCode((bytes) => {
      // 248 and up would favour the first few, so they are passed over.
      calls += 1
      bytes.fill(calls === 1 ? 248 : 32)
      return bytes
    })
    expect(code).toBe("BBBBBB")
    expect(calls).toBe(2)
  })

  it.each([
    ["ABC234", "ABC234"],
    [" abc-234 ", "ABC234"],
    ["abc 234", "ABC234"],
    ["ABC23", null],
    ["ABC2345", null],
    ["ABC1O0", null],
    ["ABC23!", null],
    ["", null],
    ["-".repeat(1000) + "ABC234", null],
  ])("is read from what a person types: %s", (typed, code) => {
    expect(readCode(typed)).toBe(code)
  })

  it("gives the id that the host is found under", () => {
    expect(peerIdOf("ABC234")).toBe("inn-game-ABC234")
  })
})
