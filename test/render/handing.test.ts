import { describe, expect, it } from "vitest"
import {
  createHandings,
  HANDING_SECONDS,
  passedOver,
  reachedOut,
} from "@/src/render/handing"
import type { KeyHolder, Keys } from "@/src/sim/state"

const ann: KeyHolder = { kind: "player", id: "ann" }
const gus: KeyHolder = { kind: "guest", id: "gus" }
const keys = (one: KeyHolder, two: KeyHolder = "rack"): Keys => ({
  ...{ "room-3": one, "room-1": two },
})

describe("a key that changes hands", () => {
  it.each([
    ["is taken from its hook", "rack", ann],
    ["is put back", ann, "rack"],
    ["is given to a guest", ann, gus],
  ] as const)("is seen when it %s", (_, from, to) => {
    const handings = createHandings()
    expect(handings.at(keys(from), 2.8)).toEqual([])
    expect(handings.at(keys(from), 2.9)).toEqual([])
    expect(handings.at(keys(to), 3)).toEqual([
      { room: "room-3", from, to, since: 3 },
    ])
    expect(handings.at(keys(to), 3 + HANDING_SECONDS / 2)).toHaveLength(1)
    expect(handings.at(keys(to), 3 + HANDING_SECONDS)).toEqual([])
  })

  it("isn't when a guest's old key goes back by itself", () => {
    const handings = createHandings()
    handings.at(keys(gus, ann), 1.9)
    expect(handings.at(keys("rack", gus), 2)).toEqual([
      { room: "room-1", from: ann, to: gus, since: 2 },
    ])
  })

  it("is forgotten when time jumps back, as in another game", () => {
    const handings = createHandings()
    handings.at(keys("rack"), 5.9)
    handings.at(keys(ann), 6)
    expect(handings.at(keys(ann), 1)).toEqual([])
    expect(handings.at(keys("rack"), 0.5)).toEqual([])
  })

  it("is forgotten when nothing was drawn for longer than it takes", () => {
    const handings = createHandings()
    handings.at(keys("rack"), 1)
    const back = 1.01 + HANDING_SECONDS
    expect(handings.at(keys(ann), back)).toEqual([])
    expect(handings.at(keys(ann), back + 0.1)).toEqual([])
    expect(handings.at(keys("rack"), back + 0.2)).toHaveLength(1)
  })

  it("isn't seen for one of a room that has only just been built", () => {
    const handings = createHandings()
    handings.at(keys("rack"), 1)
    const more = { ...keys("rack"), "room-6": ann, "room-7": "rack" } as const
    expect(handings.at(more, 1.1)).toEqual([])
  })

  it("is no longer on its way to someone when it goes back by itself", () => {
    const handings = createHandings()
    handings.at(keys(ann), 1)
    expect(handings.at(keys(gus), 1.1)).toHaveLength(1)
    expect(handings.at(keys("rack"), 1.2)).toEqual([])
  })

  it("is reached for, passes over, and is let go of", () => {
    expect([reachedOut(0), reachedOut(HANDING_SECONDS)]).toEqual([0, 0])
    expect([passedOver(0), passedOver(HANDING_SECONDS)]).toEqual([0, 1])
    const times = Array.from(
      { length: 41 },
      (_, i) => (i / 40) * HANDING_SECONDS,
    )
    expect(Math.max(...times.map(reachedOut))).toBe(1)
    times.slice(1).forEach((time, i) => {
      expect(Math.abs(reachedOut(time) - reachedOut(times[i]))).toBeLessThan(
        0.2,
      )
      expect(passedOver(time)).toBeGreaterThanOrEqual(passedOver(times[i]))
      // It leaves only once the hand is out.
      if (passedOver(time) === 0) return
      if (passedOver(time) < 1) expect(reachedOut(time)).toBeGreaterThan(0.5)
    })
  })
})
