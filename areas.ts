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
  "sim/yard/": "outside/combat/sim/yard/",
  "sim/raid/": "outside/combat/sim/raid/",
  "sim/town/": "outside/town/sim/",
  "render/yard/yardView": "outside/town/render/yardView",
  "render/yard/streetScene": "outside/town/render/streetScene",
  "render/yard/leftThings": "outside/town/render/leftThings",
  "render/yard/": "outside/combat/render/yard/",
  "render/raid/": "outside/combat/render/raid/",
  "render/town/": "outside/town/render/",
  "session/yard/pocket": "outside/town/session/pocket",
  "session/yard/": "outside/combat/session/",
  "ui/yard/showYard": "outside/town/ui/showYard",
  "ui/yard/": "outside/combat/ui/yard/",
  "ui/raid/": "outside/combat/ui/raid/",
  "ui/town/": "outside/town/ui/",
  "net/": "shared/net/",
  "sim/input": "shared/sim/input",
  "sim/random": "shared/sim/random",
  "sim/floorBoards": "shared/sim/floorBoards",
  "sim/check/is": "shared/sim/is",
  "session/backgroundTimer": "shared/session/backgroundTimer",
  "session/claimSeat": "shared/session/claimSeat",
  "session/devices": "shared/session/devices",
  "session/fixedStep": "shared/session/fixedStep",
  "session/gamepad": "shared/session/gamepad",
  "session/gate": "shared/session/gate",
  "session/guestGame": "shared/session/guestGame",
  "session/inputQueue": "shared/session/inputQueue",
  "session/keyboard": "shared/session/keyboard",
  "session/localGame": "shared/session/localGame",
  "session/loop": "shared/session/loop",
  "session/memory": "shared/session/memory",
  "session/mouse": "shared/session/mouse",
  "session/room": "shared/session/room",
  "session/rules": "shared/session/rules",
  "session/seat": "shared/session/seat",
  "session/timeline": "shared/session/timeline",
  "session/together": "shared/session/together",
  "session/watchers": "shared/session/watchers",
  "ui/GameMenu": "shared/ui/GameMenu",
  "ui/FullScreen": "shared/ui/FullScreen",
  "ui/HowToPlay": "shared/ui/HowToPlay",
  "ui/menuKeys": "shared/ui/menuKeys",
  "render/easing": "shared/render/easing",
  "render/bendable": "shared/render/bendable",
  "render/camera": "shared/render/camera",
  "render/space": "shared/render/space",
  "render/shapes": "shared/render/shapes",
  "render/patterns": "shared/render/patterns",
  "render/surfaces": "shared/render/surfaces",
  "render/shaders": "shared/render/shaders",
  "render/readyMesh": "shared/render/readyMesh",
  "render/finish": "shared/render/finish",
  "render/quality": "shared/render/quality",
  "render/stance": "shared/render/stance",
  "render/stride": "shared/render/stride",
  "render/figures": "shared/render/figures",
  "render/bodies": "shared/render/bodies",
  "render/heads": "shared/render/heads",
  "render/clothes": "shared/render/clothes",
  "sim/token": "shared/sim/token",
  "session/yard/streetControls": "outside/town/session/streetControls",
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
