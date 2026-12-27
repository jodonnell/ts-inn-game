import { describe, expect, it } from "vitest"
import { dealOut, slowestFirst } from "@/scripts/github/shards"

const files = Array.from({ length: 23 }, (_, i) => `test/${i}.test.ts`)
const SLOW = { "test/3.test.ts": 60, "test/7.test.ts": 50, "gone.test.ts": 9 }

describe("dealOut", () => {
  it("gives each file to one machine, on whichever it is worked out", () => {
    const dealt = dealOut(files, 4, SLOW)
    expect(dealt).toHaveLength(4)
    expect(dealt.flat().toSorted()).toEqual(files.toSorted())
    expect(dealOut(files.toReversed(), 4, SLOW)).toEqual(dealt)
  })

  it("keeps slow files apart, with fewer others beside them", () => {
    const dealt = dealOut(files, 4, SLOW)
    const [three, seven] = Object.keys(SLOW).map((slow) =>
      dealt.find((each) => each.includes(slow))!,
    )
    expect(three).toEqual(["test/3.test.ts"])
    expect(seven).toEqual(["test/7.test.ts"])
    const others = dealt.filter((each) => each !== three && each !== seven)
    const [fewer, more] = others.map(({ length }) => length).toSorted()
    expect(more - fewer).toBeLessThanOrEqual(1)
  })
})

describe("slowestFirst", () => {
  it("starts with what takes longest, so that none of it is left for the end", () => {
    const sorted = slowestFirst(files, SLOW)
    expect(sorted.slice(0, 2)).toEqual(["test/3.test.ts", "test/7.test.ts"])
    expect(sorted.toSorted()).toEqual(files.toSorted())
  })
})
