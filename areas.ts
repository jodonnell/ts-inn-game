/*
 * The parts that the code is in, so that a change of one needs no look at the others: see
 * docs/areas.md.
 */

export type Area = "shared" | "inn" | "combat" | "town" | "game"

/** What each may import besides itself. */
export const MAY_IMPORT: Readonly<Record<Area, readonly Area[]>> = {
  shared: [],
  inn: ["shared"],
  combat: ["shared"],
  town: ["shared", "combat"],
  game: ["shared", "inn", "combat", "town"],
}

/** Where they are in src/. */
const FOLDERS: readonly (readonly [folder: string, area: Area])[] = [
  ["shared/", "shared"],
  ["outside/combat/", "combat"],
  ["outside/town/", "town"],
  ["game/", "game"],
]

/** The inn has these in src/ itself. */
const INNS = ["sim", "net", "save", "session", "render", "ui"]

/** Whose a file is, by its path in src/, and its path in that area. */
export const areaIn = (
  path: string,
): Readonly<{ area: Area; path: string }> => {
  const own = FOLDERS.find(([folder]) => `${path}/`.startsWith(folder))
  if (own) return { area: own[1], path: path.slice(own[0].length) }
  // What is above all folders puts the game together.
  return { area: INNS.includes(path.split("/")[0]) ? "inn" : "game", path }
}

/**
 * Whose tests a file has, or helps with, by its path in test/. What lies in test/ itself
 * helps the inn's, but for the tests of the game as a whole.
 */
export const areaOfTest = (path: string): Area => {
  if (path.includes("/")) return areaIn(path).area
  return /\.test\.tsx?$/.test(path) ? "game" : "inn"
}
