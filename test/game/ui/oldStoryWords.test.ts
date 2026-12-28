import { describe, expect, it } from "vitest"
import { STORIES } from "@/src/game/sim/stories/residents"
import { lineOf } from "@/src/outside/town/sim/lines"
import { townWordsOf } from "@/src/outside/town/ui/townWords"

/* What those want who live here is somewhere else in the town that there was before. */

const NOT_THERE =
  /workshop|diner|forest|logging|taller|cafeter|bosque|madereros|gas station|gasolinera, hay|cold room|cámara/i

describe.each(["en", "es"] as const)(
  "the stories in the old town, in %s",
  (locale) => {
    const words = townWordsOf(locale, "old")
    const steps = Object.values(STORIES).flatMap((each) => each.steps)

    it("name no place that isn't there", () => {
      for (const { asks, waits } of steps)
        for (const line of [asks, waits]) {
          expect(words.lines[line].join(" ")).not.toMatch(NOT_THERE)
          expect(words.lines[line]).toHaveLength(lineOf(line).pages)
        }
    })

    it("has the pan stood on what there is", () => {
      const { leave } = words.errands.jamPan
      expect(leave).not.toBe(townWordsOf(locale).errands.jamPan.leave)
    })
  },
)
