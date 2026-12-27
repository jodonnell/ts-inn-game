import { describe, expect, it, vi } from "vitest"
import { createGame } from "@/src/sim/state"
import { quietInn as inn } from "../quietInn"
import { frozenTick, isPlainData } from "./frozen"

class Thing {
  a = 1
}

describe("what a state may hold", () => {
  it("is all that is the same once it has been JSON", () => {
    const plain = { a: [1, "b", null, true, { c: -1.5 }], d: {}, e: [] }
    expect(isPlainData(plain)).toBe(true)
    expect(JSON.parse(JSON.stringify(plain))).toStrictEqual(plain)
  })

  it.each<[string, unknown]>([
    ["a field that is undefined", { a: undefined }],
    ["an item that is undefined", [undefined]],
    ["a gap in a list", Object.assign([1], { length: 2 })],
    ["a list with a field", Object.assign([1], { a: 1 })],
    ["a list with a gap and a field", Object.assign([1], { length: 2, a: 1 })],
    ["no number", { a: NaN }],
    ["no end", { a: Infinity }],
    ["minus nothing", { a: -0 }],
    ["a function", { a: () => 1 }],
    ["a symbol", { a: Symbol("a") }],
    ["a field by a symbol", { [Symbol("a")]: 1 }],
    ["a date", { a: new Date(0) }],
    ["a set", { a: new Set([1]) }],
    ["a map", { a: new Map([[1, 1]]) }],
    ["something of a class", { a: new Thing() }],
  ])("isn't %s, however deep", (_, wrong) => {
    for (const data of [wrong, { deep: [{ wrong }] }]) {
      expect(isPlainData(data)).toBe(false)
      expect(() =>
        expect(JSON.parse(JSON.stringify(data))).toStrictEqual(data),
      ).toThrow()
    }
  })

  it("can't be changed any more once it was looked at", () => {
    const data = { a: [{ b: 1 }] }
    isPlainData(data)
    expect(() => {
      data.a[0].b = NaN
    }).toThrow(TypeError)
  })
})

it("looks at what a step has left as it was only once", () => {
  const start = createGame(inn, { seed: 1, players: ["ann"] })
  const next = frozenTick(inn, start)
  const freeze = vi.spyOn(Object, "freeze")
  const stringify = vi.spyOn(JSON, "stringify")
  frozenTick(inn, next)
  expect(stringify).not.toHaveBeenCalled()
  // Only those of hundreds of things and people that the step has changed
  expect(freeze.mock.calls.length).toBeLessThan(Object.keys(next).length)
  vi.restoreAllMocks()
})

it("fails for a state that isn't plain", () => {
  const start = createGame(inn, { seed: 1, players: ["ann"] })
  expect(() => frozenTick(inn, { ...start, noVacancy: undefined })).toThrow()
})
