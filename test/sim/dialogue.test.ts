import { describe, expect, it } from "vitest"
import { DIALOGUE } from "@/src/sim/dialogue"

describe("the dialogue", () => {
  it("has no line that nobody can say, or choice to one that isn't there", () => {
    const starts = ["needsRoom", "assigned", "reassigned", "complaint"]
    const answers = Object.values(DIALOGUE).flatMap(({ choices }) =>
      choices.map(({ next }) => next),
    )
    expect([...starts, ...answers].toSorted()).toEqual(
      Object.keys(DIALOGUE).toSorted(),
    )
  })

  it("tells the choices of a line apart", () => {
    for (const { choices } of Object.values(DIALOGUE)) {
      expect(new Set(choices.map(({ id }) => id)).size).toBe(choices.length)
    }
  })
})
