import { describe, expect, it } from "vitest"
import { keyShape, madeBed, unmadeBed } from "@/src/render/things"
import { coversOf } from "./looking"

describe("a bed", () => {
  it.each([
    ["made", madeBed],
    ["unmade", unmadeBed],
  ])("has a quilt on plain linen when it is %s", (_, bed) => {
    const covers = coversOf(bed({ x: 13, z: 7, width: 2, depth: 2 }))
    expect(covers.map(({ pattern }) => pattern).sort()).toEqual([
      "plain",
      "sprigs",
    ])
    // Cloth doesn't shine.
    for (const { gloss } of covers) expect(gloss).toBe(0)
  })
})

it("has brass keys with a matt tag", () => {
  const glosses = coversOf(keyShape(0xff0000)).map(({ gloss }) => gloss)
  expect(Math.min(...glosses)).toBe(0)
  expect(Math.max(...glosses)).toBeGreaterThan(1)
})
