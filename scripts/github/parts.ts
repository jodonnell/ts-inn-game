import { areaIn, areaOfTest, type Area } from "../../areas.ts"

/*
 * Which tests a change needs. The inn and what is outside know nothing of each other, so a
 * change of one leaves the tests of the other alone: see docs/areas.md. The tests of the
 * game on top run for either.
 */

export type Part = "none" | "inn" | "outside" | "all"

/** Docs, and what is there for Claude, change nothing of the game or its tests. */
const DOCS = /^(docs|\.claude)\/|\.(md|org)$/

/** Whose browser tests are in these folders of e2e/. All right in it are the inn's. */
const SPECS: Readonly<Record<string, Area>> = { outside: "town", game: "game" }

const areaOfSpec = (path: string): Area => {
  const [folder, ...rest] = path.split("/")
  if (rest.length > 0) return SPECS[folder] ?? "game"
  return path.endsWith(".spec.ts") ? "inn" : "game"
}

/** Whose a file is, by its path from the root, or null for what is no code of the game. */
export const areaOf = (file: string): Area | null => {
  const [top, ...rest] = file.split("/")
  const path = rest.join("/")
  if (top === "src") return areaIn(path).area
  if (top === "test") return areaOfTest(path)
  return top === "e2e" ? areaOfSpec(path) : null
}

/** What has to be tested once these files are changed: in any doubt all of it. */
export const partOf = (files: readonly string[]): Part => {
  const parts = files
    .filter((file) => !DOCS.test(file))
    .map((file): Part => {
      const area = areaOf(file)
      if (area === "inn") return "inn"
      return area === "combat" || area === "town" ? "outside" : "all"
    })
  const [first = "none", ...others] = new Set(parts)
  return others.length > 0 ? "all" : first
}
