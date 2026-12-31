import { areaIn, areaOfTest, type Area } from "../../areas.ts"

/*
 * Which tests a change needs. The fight and the town know nothing of the game on top, so a
 * change of them leaves the tests of what all share alone: see docs/areas.md. The tests of
 * the game on top run for them too.
 */

export type Part = "none" | "outside" | "all"

/** Docs, and what is there for Claude, change nothing of the game or its tests. */
const DOCS = /^(docs|\.claude)\/|\.(md|org)$/

/** Whose a file is, by its path from the root, or null for what is no code of the game. */
export const areaOf = (file: string): Area | null => {
  const [top, ...rest] = file.split("/")
  const path = rest.join("/")
  if (top === "src") return areaIn(path).area
  if (top === "test") return areaOfTest(path)
  return top === "e2e" ? "game" : null
}

/** What has to be tested once these files are changed: in any doubt all of it. */
export const partOf = (files: readonly string[]): Part => {
  const parts = files
    .filter((file) => !DOCS.test(file))
    .map((file): Part => {
      const area = areaOf(file)
      return area === "combat" || area === "town" ? "outside" : "all"
    })
  const [first = "none", ...others] = new Set(parts)
  return others.length > 0 ? "all" : first
}
