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

it("still reads the codes of before anything was added to what is said and sold", () => {
  const all = Array.from({ length: 0x800 }, (_, at) => String.fromCharCode(at))
  const first = all.slice(
    0,
    all.findLastIndex((each) => lengthened(each) === '"room-5-pillow":') + 1,
  )
  const pieces = createHash("sha256").update(first.map(lengthened).join())
  expect([first.length, pieces.digest("hex").slice(0, 12)]).toEqual([
    1372,
    "5d1068aa9088",
  ])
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
