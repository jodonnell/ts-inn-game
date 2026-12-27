import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { DIALOGUE } from "@/src/sim/dialogue"

describe("the dialogue", () => {
  it("has no line that nobody says", () => {
    const rules = readdirSync("src/sim", { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".ts"))
      .map((file) => readFileSync(`src/sim/${file}`, "utf8"))
    // Somebody says those that the rules name, or a choice leads to: a type names all there are.
    const named = new Set(
      rules.flatMap((text) =>
        [...text.matchAll(/(?<!\| )"(\w+)"/g)].map(([, name]) => name),
      ),
    )
    const lines = Object.keys(DIALOGUE)
    expect(lines.filter((line) => !named.has(line))).toEqual([])
  })

  it("tells the choices of a line apart", () => {
    for (const { choices } of Object.values(DIALOGUE)) {
      expect(new Set(choices.map(({ id }) => id)).size).toBe(choices.length)
    }
  })
})
