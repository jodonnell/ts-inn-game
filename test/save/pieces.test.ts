import { createHash } from "node:crypto"
import { expect, it } from "vitest"
import { lengthened, shortened } from "@/src/save/pieces"
import { writeSave } from "@/src/save/format"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

const save = writeSave(createGame(innWorld, { seed: 1, players: ["ann"] }))

it("says a save in far fewer characters, and the same again", () => {
  const short = shortened(save)
  expect(short.length).toBeLessThan(save.length / 2)
  expect(lengthened(short)).toBe(save)
})

it("has a character for each piece that no other has, in one or two bytes", () => {
  const all = Array.from({ length: 0x800 }, (_, at) => String.fromCharCode(at))
  const pieces = all.map(lengthened).filter((piece, at) => piece !== all[at])
  expect(pieces.length).toBeGreaterThan(200)
  expect(new Set(pieces).size).toBe(pieces.length)
  for (const piece of pieces) {
    // It is there as it is in a save, and gets one character, also beside others.
    expect(piece).toMatch(/^[ -~]{4,}$/)
    expect(shortened(piece)).toHaveLength(1)
    expect(lengthened(shortened(`${piece}${piece}7`))).toBe(`${piece}${piece}7`)
  }
})

/*
 * Players have codes of games that go by the place of each piece. So none may ever move, go or
 * be added, and there is no reason to: what has no character is packed as it is.
 */
it("has the same pieces in the same places for good", () => {
  const all = Array.from({ length: 0x800 }, (_, at) => String.fromCharCode(at))
  const pieces = createHash("sha256").update(
    JSON.stringify(all.map(lengthened)),
  )
  expect(pieces.digest("hex")).toBe(
    "4f6a466ebc89955498731cb9a0877e9c88f5d52b6b0f5aee665742d4fd8d20ea",
  )
})

it("doesn't choke on a text that is nothing but characters for long pieces", () => {
  const all = Array.from({ length: 0x800 }, (_, at) => String.fromCharCode(at))
  const long = all.filter((each) => lengthened(each).length > 15)
  const times = Math.ceil(2 ** 20 / long.length)
  // One pass takes far less than a second. One for each piece takes many.
  const before = performance.now()
  const text = lengthened(long.join("").repeat(times))
  expect(performance.now() - before).toBeLessThan(3000)
  expect(text).toHaveLength(times * lengthened(long.join("")).length)
})
