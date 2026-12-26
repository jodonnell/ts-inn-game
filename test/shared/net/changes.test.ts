import { describe, expect, it } from "vitest"
import { changed, changeOf } from "@/src/shared/net/changes"

/** What the other end has after a change came to it as text. */
const across = (before: unknown, after: unknown) =>
  changed(before, JSON.parse(JSON.stringify(changeOf(before, after))))

describe("a change", () => {
  it.each([
    ["nothing new", { a: 1, b: [1, 2] }, { a: 1, b: [1, 2] }],
    ["a value", { a: 1, b: { c: 2, d: 3 } }, { a: 1, b: { c: 2, d: 4 } }],
    ["something more", { a: 1 }, { a: 1, b: { c: 2 } }],
    ["something gone", { a: 1, b: 2 }, { a: 1 }],
    ["null, for a thing", { a: { b: 1 } }, { a: null }],
    ["a thing, for null", { a: null }, { a: { b: 1 } }],
    ["one of a list", { a: [{ b: 1 }, { b: 2 }] }, { a: [{ b: 1 }, { b: 3 }] }],
    ["a longer list", { a: [1] }, { a: [1, 2] }],
    ["a shorter list", { a: [1, 2] }, { a: [2] }],
    ["a list, for a thing", { a: { 0: 1 } }, { a: [1] }],
    ["another order", { a: 1, b: 2, c: 3 }, { c: 3, a: 1, b: 2 }],
    ["something more in front", { b: 2 }, { a: 1, b: 2 }],
    ["names all objects know", { a: 1 }, { a: 1, constructor: 2, toString: 3 }],
    ["a name that is special", {}, JSON.parse('{ "__proto__": { "a": 1 } }')],
  ])("brings %s", (_, before, after) => {
    // As text, so that the order counts too.
    expect(JSON.stringify(across(before, after))).toBe(JSON.stringify(after))
  })

  it("leaves out what is undefined, as text does", () => {
    expect(across({ a: 1, b: 2 }, { a: undefined, b: 2 })).toStrictEqual({
      b: 2,
    })
    expect(across({ b: 2 }, { a: undefined, b: 2 })).toStrictEqual({ b: 2 })
  })

  it("says nothing of what stayed the same", () => {
    const large = Object.fromEntries(
      Array.from({ length: 500 }, (_, i) => [`thing-${i}`, { at: i }]),
    )
    const after = { step: 2, large: { ...large, "thing-3": { at: 0 } } }
    const text = JSON.stringify(changeOf({ step: 1, large }, after))
    expect(text).toContain("thing-3")
    expect(text).not.toContain("thing-4")
  })

  it("leaves what it changes as it was, and keeps the rest of it", () => {
    const before = { a: { b: 1 }, c: { d: 1 } }
    const after = across(before, { a: { b: 2 }, c: { d: 1 } })
    expect(before).toStrictEqual({ a: { b: 1 }, c: { d: 1 } })
    expect((after as typeof before).c).toBe(before.c)
  })

  it.each([
    ...[undefined, null, 5, "to", [], {}, { in: null }, { in: 5 }],
    ...[{ in: { a: null } }, { in: { x: { in: {} } } }, { in: {}, gone: 5 }],
  ])("makes nothing whole of what is no change of it: %j", (wrong) => {
    const after = changed({ a: { b: 1 } }, wrong)
    expect(after).not.toStrictEqual({ a: { b: 1 } })
  })
})
