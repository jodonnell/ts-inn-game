import { describe, expect, it } from "vitest"
import { chooseGame } from "@/src/chooseGame"
import {
  codeInLink,
  createCode,
  createToken,
  isToken,
  inviteLink,
  peerIdOf,
  readCode,
} from "@/src/net/rooms"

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

describe("an invite link", () => {
  it("holds the code where no web server sees it, and nothing else of this page", () => {
    expect(inviteLink("https://a.example/inn/?seat=1&e2e#x", "ABC234")).toBe(
      "https://a.example/inn/#room=ABC234",
    )
  })

  it("leads to the new game, without the ?new of older links", () => {
    const link = inviteLink("https://a.example/?new&locale=es", "ABC234")
    expect(link).toBe("https://a.example/#room=ABC234")
    expect(chooseGame(new URL(link).search)).toBe("new")
    expect(codeInLink(link)).toBe("ABC234")
  })

  it.each([
    ["https://a.example/#room=abc234", "ABC234"],
    ["https://a.example/#room=nope", null],
    ["https://a.example/", null],
    ["not a link", null],
  ])("is read: %s", (link, code) => {
    expect(codeInLink(link)).toBe(code)
  })
})

describe("a token", () => {
  it("is long, and another one each time", () => {
    const tokens = Array.from({ length: 50 }, () => createToken())
    expect(new Set(tokens).size).toBe(50)
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Z2-9]{24}$/)
      expect(isToken(token)).toBe(true)
    }
  })

  it.each([null, 5, "", "ABC234", "a".repeat(24), "A".repeat(25)])(
    "is not %j",
    (other) => expect(isToken(other)).toBe(false),
  )
})
