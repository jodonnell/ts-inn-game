import { expect, it } from "vitest"
import { townWordsOf } from "@/src/outside/town/ui/townWords"

it("speaks of the diner, and not of an inn, to those who live in it", () => {
  for (const locale of ["en", "es"] as const) {
    const { goHome } = townWordsOf(locale, "refuge")
    expect(goHome).not.toMatch(/inn|posada/)
    expect(goHome).not.toBe(townWordsOf(locale).goHome)
  }
})
