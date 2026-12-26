import { describe, expect, it } from "vitest"
import { dayWith, withAllLying } from "./sallysDay"

describe("a day of Sally's that tests look at", () => {
  const day = dayWith(["room-1"])

  it("is played once, and another for other rooms, seeds or things that lie there", () => {
    expect(dayWith(["room-1"], 1)).toBe(day)
    for (const other of [
      dayWith([]),
      dayWith(["room-1"], 2),
      dayWith(["room-1"], 1, withAllLying),
    ])
      expect(other).not.toEqual(day)
  })

  it("can't be changed by one test for another", () => {
    expect(() => (day as unknown[]).pop()).toThrow(TypeError)
    const { maid } = day.at(-1)!
    expect(() => Object.assign(maid, { here: undefined })).toThrow(TypeError)
  })
})
