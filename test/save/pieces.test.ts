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
