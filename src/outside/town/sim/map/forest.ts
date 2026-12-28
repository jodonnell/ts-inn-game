import type { Ground } from "./ground"
import type { Piece, TownThing } from "./kinds"
import type { Part } from "./part"
import { standing, type Row } from "./things"

/*
 * The forest that everything stands in, down to the highway: firs, the ways between them, and
 * the old logging road, which a truck and its load have shut. It is as wide as the lakeside
 * south of the highway.
 */

export const FOREST = { width: 128, depth: 52 }

const piece = (x: number, y: number, width: number, depth: number): Piece => ({
  ...{ x, y, width, depth },
})

/** Where it is closed: past these the forest only goes on. */
const EDGE = { west: 26, east: 122.6, north: 6.5 }

/** The old logging road, from the crossing at the highway up into the hills. */
export const MILL_ROAD = piece(77.5, 0, 6, FOREST.depth)
/** From the diner's lot down to the highway, for cars, */
export const DRIVE = piece(44, 36, 6, 16)
/** and the ways through the trees: from the back of the diner to the back of the station, */
export const PATHS = {
  toRoad: piece(56, 17, 22, 2.2),
  toStation: piece(83, 24.6, 15, 2.2),
  /** past where somebody has camped, */
  toCamp: piece(68.4, 19, 2, 6),
  camp: piece(65.6, 24.4, 8, 6.4),
  /** from the west of the diner to where an ambulance got stuck, */
  toAmbulance: piece(20, 14.6, 12, 2.4),
  /** on from there to where loggers lived, */
  toLoggers: piece(8.6, 20.6, 2.4, 6),
  /** and from the diner's lot to the highway by the crossing. */
  toLot: piece(57, 33.4, 9.4, 2.2),
  down: piece(64.4, 33.4, 2.2, 18.6),
}
const ways = Object.values(PATHS)

/** Where no tree stands. */
const clear = (own: readonly Piece[]): readonly Piece[] => [
  ...[DRIVE, MILL_ROAD, ...ways, ...own],
  piece(0, 50.2, FOREST.width, 2),
]
const isClear = (all: readonly Piece[], x: number, y: number) =>
  all.some(
    (each) =>
      x > each.x - 0.95 &&
      x < each.x + each.width + 0.25 &&
      y > each.y - 0.95 &&
      y < each.y + each.depth + 0.25,
  )

/** The same mess every time, from 0 to 1. */
const mess = (seed: number) => {
  const x = Math.sin(seed * 91.7 + 47.3) * 24634.6345
  return x - Math.floor(x)
}
/** So far apart they stand, so that one gets through everywhere and sees not far. */
const APART = 2.7
const tenth = (tiles: number) => Math.round(tiles * 10) / 10

const firs = (all: readonly Piece[]): readonly Row[] => {
  const { west, east, north } = EDGE
  const [columns, lines] = [
    Math.floor((east - west) / APART),
    Math.floor((FOREST.depth - north) / APART),
  ]
  return Array.from({ length: columns * lines }, (_, i): readonly Row[] => {
    const [column, line] = [i % columns, Math.floor(i / columns)]
    const seed = column * 31 + line * 7.3
    // Every other row stands in the gaps of that before it.
    const x = tenth(
      west + (column + (line % 2) * 0.45 + 0.05 + mess(seed) * 0.5) * APART,
    )
    const y = tenth(north + (line + 0.05 + mess(seed + 5) * 0.55) * APART)
    if (isClear(all, x, y) || x > east - 0.8) return []
    const what = mess(seed + 9)
    if (what < 0.05) return [["stump", x, y, 0.9, 0.9]]
    return [["pine", x, y, 0.7, 0.7]]
  }).flat()
}

const ROWS: readonly Row[] = [
  // Where nobody gets
  ["woods", 0, 0, 76.6, EDGE.north],
  ["woods", 76.6, 0, 8, 4.4],
  ["woods", 84.6, 0, 43.4, EDGE.north],
  // In the west, round the ambulance and the way to it
  ["woods", 0, EDGE.north, EDGE.west, 2.5],
  ["woods", 0, 9, 8, 12],
  ["woods", 23, 9, EDGE.west - 23, 5.6],
  ["woods", 23, 17, EDGE.west - 23, 4],
  // and round the loggers' clearing and the way there
  ["woods", 0, 21, 8.2, 5],
  ["woods", 11.4, 21, EDGE.west - 11.4, 5],
  ["woods", 0, 26, 3, 10],
  ["woods", 0, 36, 3, FOREST.depth - 36],
  ["woods", 23, 26, EDGE.west - 23, 10],
  ["woods", 23, 36, EDGE.west - 23, FOREST.depth - 36],
  ["woods", 3, 46, 20, FOREST.depth - 46],
  ["woods", EDGE.east, EDGE.north, 5.4, FOREST.depth - EDGE.north],
  // The truck that took the bend too fast, and its load, over all of the logging road
  ["logTrailer", 78.6, 6.6, 6, 2.4],
  ["truckCab", 74, 7, 4.4, 2.4, "w"],
  ["log", 77.4, 9.8, 5.6, 0.7],
  ["log", 78.6, 11.6, 4.8, 0.7],
  // On the highway: another truck, which hasn't got far, and who came up behind it
  ["logTrailer", 32.6, 53.2, 2.4, 5.6, "e"],
  ["truckCab", 33.4, 59, 4.4, 2.4],
  ["log", 36.4, 54.2, 4.8, 0.7],
  ["log", 36, 56.4, 0.7, 2, "e"],
  ["car", 47.6, 54.4, 3.8, 1.8],
  ["van", 69, 58, 4.4, 2],
  ["car", 98, 54.6, 3.8, 1.8],
  // Who comes from the west is told where they are, and where there is what.
  ["carvedSign", 55, 51, 3.4, 0.5],
  ["arrowSign", 75, 50.8, 1.4, 0.4],
  // The school bus, which waits for the children still
  ["bus", 78.4, 28.4, 2.4, 8, "e"],
  ["car", 80.6, 41, 1.9, 3.9, "s"],
  // Logs that lay there before the road did
  ["log", 60.4, 20.4, 4.2, 0.8],
  ["log", 88.6, 27.8, 4.6, 0.8],
  ["log", 60.6, 40.6, 0.8, 4.2, "e"],
  ["log", 93.4, 40.2, 4.2, 0.8],
  // Somebody has camped here, and left in a hurry
  ["campTent", 66.2, 25, 2.4, 2.6],
  ["campfire", 69.6, 27.4, 1.1, 1.1],
  ["suitcases", 72, 25.4, 1, 1],
  ["log", 68.4, 29.6, 3, 0.7],
]

/** Before what is to be read or seen from the road, as the camera looks at it. */
export const VIEWS: readonly Piece[] = [
  piece(54, 50, 9, 5),
  piece(74, 50, 8, 5),
  // The truck, with its one light
  piece(35, 58, 9, 8),
]

/** All of it, but where the other parts have their clearings. */
export const forestWith = (clearings: readonly Piece[]): Part => {
  const things: readonly TownThing[] = standing(ROWS)
  const among = things
    .filter(({ kind }) => kind !== "woods")
    .map((thing) => ({ ...thing }))
  const ground: readonly Ground[] = [
    { is: "moss", ...piece(0, 0, FOREST.width, FOREST.depth + 1) },
    { is: "gravel", ...MILL_ROAD },
    { is: "gravel", ...DRIVE },
    ...ways.map((way) => ({ is: "earth" as const, ...way })),
  ]
  return {
    ...{ houses: [], ground },
    things: [
      ...things,
      ...standing(firs(clear([...clearings, ...VIEWS, ...among]))),
    ],
    places: [
      {
        ...{ id: "camp", danger: 2, at: { x: 71, y: 28.8 } },
        area: piece(65, 24, 9, 7),
      },
      {
        ...{ id: "millRoad", danger: 2, at: { x: 82, y: 26 } },
        area: piece(76.6, 0, 8, FOREST.depth),
      },
      {
        ...{ id: "forest", danger: 2, at: { x: 62, y: 18 } },
        area: piece(0, 0, FOREST.width, FOREST.depth),
      },
    ],
    posts: [
      { id: "camp", kind: "runner", x: 71.4, y: 29 },
      { id: "millRoad", kind: "spitter", x: 82.4, y: 21 },
      { id: "logs", kind: "runner", x: 80.4, y: 14.4 },
      { id: "forestWest", kind: "runner", x: 38.6, y: 44.4 },
      { id: "forestEast", kind: "runner", x: 91.6, y: 34.4 },
    ],
  }
}
