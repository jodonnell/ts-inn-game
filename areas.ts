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

/**
 * Files, and folders with a slash after them, that belong elsewhere than where they still
 * are, and where they go.
 */
const STILL_AT: Readonly<Record<string, string>> = {
  "sim/town/acts": "game/sim/acts",
  "sim/town/home": "game/sim/home",
  "sim/town/places": "game/sim/places",
  "sim/town/begin": "game/sim/begin",
  "sim/town/config": "game/sim/config",
  "sim/town/step": "game/sim/stepTown",
  "render/trophy": "game/render/trophy",
  "ui/town/TownHud": "game/ui/TownHud",
  "ui/App": "game/ui/App",
  "ui/index": "game/ui/index",
}

const placeIn = (path: string) => {
  const name = path.replace(/\.tsx?$/, "")
  const [from] = Object.keys(STILL_AT)
    .filter((each) =>
      each.endsWith("/") ? name.startsWith(each) : name === each,
    )
    .sort((one, other) => other.length - one.length)
  return from === undefined ? path : STILL_AT[from] + name.slice(from.length)
}

/** The inn has these in src/ itself. */
const INNS = ["sim", "net", "save", "session", "render", "ui"]

/** Whose a file is, by its path in src/, and its path in that area. */
export const areaIn = (
  from: string,
): Readonly<{ area: Area; path: string }> => {
  const path = placeIn(from)
  const own = FOLDERS.find(([folder]) => `${path}/`.startsWith(folder))
  if (own) return { area: own[1], path: path.slice(own[0].length) }
  // What is above all folders puts the game together.
  return { area: INNS.includes(path.split("/")[0]) ? "inn" : "game", path }
}
