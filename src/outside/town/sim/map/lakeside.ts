import type {
  GroundKind,
  Piece,
  Place,
  Side,
  ThingKind,
  TownThing,
} from "./kinds"

/*
 * The inn by the lake, all of a piece: the highway along its north, the lot, the inn with its
 * front door to the road, the woods to both sides, and the lake behind it, over which nobody
 * comes. It knows nothing of the town, so that it can be put into any map that is as wide, with
 * `lakesideAt`. All is in tiles, from its own north-west corner.
 */

type Spot = Readonly<{ x: number; y: number }>

/** How far it goes. */
export const EXTENT = { width: 128, depth: 63 }

const piece = (x: number, y: number, width: number, depth: number): Piece => ({
  ...{ x, y, width, depth },
})

/** Nobody gets further west than this, where the woods go on. */
const WEST = 12

/** Two lanes, from one edge of the world to the other. */
export const HIGHWAY = piece(0, 1.4, EXTENT.width, 8)

/** Where the corner is of the floor plan that the inn has in the game. */
export const INN_AT: Spot = { x: 26, y: 11 }
const ofInn = (x: number, y: number, width: number, depth: number): Piece => ({
  ...{ x: INN_AT.x + x, y: INN_AT.y + y, width, depth },
})

export type WingId =
  | "rooms"
  | "lobby"
  | "frontRooms"
  | "closet"
  | "leanTo"
  | "passage"
  | "wayToBar"
  | "kitchen"
  | "bar"
  | "eastRooms"
  | "eastHallway"
  | "eastFrontRooms"
  | "eastStairs"
  | "secondRooms"
  | "secondHallway"
  | "secondFrontRooms"
  | "secondStairs"
/** What the inn has only once it is bought. Until then there are firs in its place. */
export const PART_IDS = [
  ...(["passage", "kitchen", "bar"] as const),
  ...(["eastWing", "secondFloor"] as const),
] as const
export type PartId = (typeof PART_IDS)[number]
export type InnWing = Piece &
  Readonly<{
    id: WingId
    /** It stands there from when on this has been bought, or from the first. */
    part?: PartId
    /** It is on top of another, and not on the ground. */
    isUpstairs?: true
  }>

const EAST_WING = {
  // Rooms 6, 8 and 10, and the hallway along them, which begins at the lobby
  rooms: ofInn(72.5, 6.5, 51, 9),
  hallway: ofInn(66.5, 15.5, 57, 5),
  // Rooms 7 and 9
  frontRooms: ofInn(77.5, 20.5, 31.5, 9),
  stairs: ofInn(67.5, 20.5, 10, 6),
}

/**
 * The inn as it stands there: the rooms that it has in the game, with their walls. A test of
 * the game on top holds it to those. Nobody gets to where a part of it is that isn't there
 * yet, so that the map is always the same, and only what is drawn differs. The wing goes on
 * past the edge of the map in the east, where nobody gets either.
 */
export const WINGS: readonly InnWing[] = [
  // Rooms 5, 3 and 1 with the hallway, and the manager's room
  { ...ofInn(0.5, 6.5, 60, 14), id: "rooms" },
  { ...ofInn(51.5, 12.5, 15, 11), id: "lobby" },
  { ...ofInn(5.5, 20.5, 31, 9), id: "frontRooms" },
  { ...ofInn(36.5, 20.5, 13, 8), id: "closet" },
  // Where the generator is
  { ...ofInn(39.5, 28.5, 4, 7), id: "leanTo" },
  { ...ofInn(59.5, 23.5, 6, 6), id: "passage", part: "passage" },
  { ...ofInn(65.5, 26.5, 12, 3), id: "wayToBar", part: "passage" },
  { ...ofInn(56.5, 29.5, 11, 7), id: "kitchen", part: "kitchen" },
  { ...ofInn(72.5, 29.5, 13, 8), id: "bar", part: "bar" },
  { ...EAST_WING.rooms, id: "eastRooms", part: "eastWing" },
  { ...EAST_WING.hallway, id: "eastHallway", part: "eastWing" },
  { ...EAST_WING.frontRooms, id: "eastFrontRooms", part: "eastWing" },
  // There are stairs only once they lead somewhere.
  { ...EAST_WING.stairs, id: "eastStairs", part: "secondFloor" },
  ...(
    [
      ["secondRooms", EAST_WING.rooms],
      ["secondHallway", EAST_WING.hallway],
      ["secondFrontRooms", EAST_WING.frontRooms],
      ["secondStairs", EAST_WING.stairs],
    ] as const
  ).map(([id, at]): InnWing => ({
    ...{ ...at, id, part: "secondFloor", isUpstairs: true },
  })),
]

/** In the lobby's north wall. One goes in northwards of it. */
export const FRONT_DOOR = ofInn(62, 12.5, 2, 1)
const DOOR = { x: 88, y: 23.5 }
/** Whoever is in here is through the door. */
const DOORSTEP = piece(DOOR.x, DOOR.y - 1.1, 2, 1.1)
/** Where players come out. */
const STARTS: readonly Spot[] = [
  { x: DOOR.x + 0.4, y: DOOR.y - 2.3 },
  { x: DOOR.x + 1.6, y: DOOR.y - 2.3 },
]
/** The neon sign, at the road, where the way into the lot goes round it. */
export const SIGN = piece(89.8, 11.7, 3.6, 0.8)

/** How far south the land goes, from the west to the east. */
const SHORE: readonly (readonly [x: number, y: number])[] = [
  ...([
    [0, 28],
    [12, 30.4],
    [20, 31.2],
    [26.4, 31],
    [27, 31.7],
  ] as const),
  ...([
    [31.4, 31.7],
    [31.8, 41.2],
    [47, 41.8],
    [62, 41.4],
  ] as const),
  ...([
    [70, 42],
    [81.8, 41.6],
    [82.4, 48.3],
    [93.4, 48.2],
  ] as const),
  ...([
    [93.8, 41.4],
    [98.2, 41.6],
    [98.4, 49.4],
    [111.2, 49.3],
  ] as const),
  ...([
    [111.8, 47.6],
    [118, 45.6],
    [124, 44],
    [128, 43],
  ] as const),
]
export const shoreAt = (x: number) => {
  const to = Math.max(
    1,
    SHORE.findIndex(([at]) => at >= x),
  )
  const [[ax, ay], [bx, by]] = [SHORE[to - 1], SHORE[to]]
  return ay + ((x - ax) / (bx - ax)) * (by - ay)
}
/** A way of boards out onto the lake, with a boat at its end. */
const JETTY = { x: 15.1, width: 1.8, to: 36.6 }
export const JETTY_AT = piece(
  ...([JETTY.x, shoreAt(JETTY.x) - 0.6] as const),
  ...([JETTY.width, JETTY.to - shoreAt(JETTY.x) + 0.6] as const),
)

/** The lake, a tile of it from west to east at a time. One sees and shoots over it. */
const WATER: readonly Piece[] = Array.from(
  { length: EXTENT.width - WEST },
  (_, i) => i + WEST,
).flatMap((x) => {
  const from = Math.max(shoreAt(x), shoreAt(x + 1))
  const all = (left: number, width: number, top: number) =>
    piece(left, top, width, EXTENT.depth - top)
  const { x: left, width, to } = JETTY
  if (x + 1 <= left || x >= left + width) return [all(x, 1, from)]
  // The jetty keeps a way free
  const [west, east] = [left - x, x + 1 - left - width]
  return [
    ...(west > 0.01 ? [all(x, west, from)] : []),
    ...(east > 0.01 ? [all(left + width, east, from)] : []),
    all(x + Math.max(0, west), 1 - Math.max(0, west) - Math.max(0, east), to),
  ]
})

export type LakesideGround = Piece & Readonly<{ is: GroundKind }>
const on = (
  is: GroundKind,
  ...[x, y, width, depth]: readonly [number, number, number, number]
): LakesideGround => ({ is, ...piece(x, y, width, depth) })

const LAKESIDE_GROUND: readonly LakesideGround[] = [
  on("moss", 0, 0, EXTENT.width, EXTENT.depth),
  // The highway, with a strip of gravel to each side
  on("gravel", 0, 0, EXTENT.width, 10.8),
  { is: "asphalt", ...HIGHWAY },
  // The lot, up to the front door
  on("asphalt", 27, 10.6, 73, 5.4),
  on("asphalt", 86.5, 16, 12, 7.5),
  on("slabs", 26.5, 16, 60, 1.5),
  on("slabs", 86.5, 22.1, 7, 1.4),
  // Ways through the woods
  on("earth", 13, 17.4, 14, 2),
  on("earth", 15, 17.4, 2, 13),
  on("earth", 99, 14.9, 23, 1.8),
  // What is beside the lobby, before the wing
  on("gravel", 92.5, 23.5, 6, 3.1),
  ...Array.from({ length: EXTENT.width * 2 }, (_, i): LakesideGround => {
    const wobbles = 0.35 * Math.sin(i * 0.9) + 0.25 * Math.sin(i * 0.37 + 2)
    const from = shoreAt(i / 2 + 0.25) + 0.3 + Math.max(-0.2, wobbles)
    return on("water", i / 2, from, 0.5, EXTENT.depth - from)
  }),
  { is: "boards", ...JETTY_AT },
  // The floors of the inn, for where its roof is thin. Those of its parts come with them.
  ...WINGS.filter(({ part }) => !part).map(
    ({ x, y, width, depth }): LakesideGround => ({
      ...{ is: "boards", x, y, width, depth },
    }),
  ),
]

type Row = readonly [
  kind: ThingKind,
  x: number,
  y: number,
  width: number,
  depth: number,
  faces?: Side,
]
/** The same mess every time, from 0 to 1. */
const mess = (seed: number) => {
  const x = Math.sin(seed * 91.7 + 47.3) * 24634.6345
  return x - Math.floor(x)
}
const TRUNK = 0.7
const pine = (x: number, y: number): Row => ["pine", x, y, TRUNK, TRUNK]

/** Where no tree of the woods stands: the ways and the clearings. */
const CLEAR: readonly Readonly<{
  x: number
  y: number
  width: number
  depth: number
}>[] = [
  // To the west: the way in, a tent, and down to the jetty
  { x: 12, y: 16.6, width: 15, depth: 3.4 },
  { x: 14.4, y: 16.6, width: 3.4, depth: 16 },
  { x: 16, y: 21, width: 6.6, depth: 6 },
  // To the east: the way in along the wing, and a picnic
  { x: 99, y: 14.4, width: 24, depth: 3.1 },
  { x: 113, y: 10.8, width: 4.4, depth: 4 },
  // A car that went off the road
  { x: 106, y: 10, width: 6.4, depth: 6 },
]
const isClear = (x: number, y: number) =>
  CLEAR.some(
    (each) =>
      x > each.x - 0.9 &&
      x < each.x + each.width + 0.2 &&
      y > each.y - 0.9 &&
      y < each.y + each.depth + 0.2,
  )
/** Whether a trunk would stand in the inn, or where a part of it will be. */
const isInInn = (x: number, y: number) =>
  WINGS.some(
    (wing) =>
      x + TRUNK > wing.x &&
      x < wing.x + wing.width &&
      y + TRUNK > wing.y &&
      y < wing.y + wing.depth,
  )
const pinesIn = (
  [x, y, width, depth]: readonly [number, number, number, number],
  apart: number,
): readonly Row[] =>
  Array.from({ length: Math.floor(width / apart) }, (_, column) =>
    Array.from({ length: Math.floor(depth / apart) }, (_, line): Row[] => {
      const seed = x + column * 31 + line * 7.3
      const at = (from: number, by: number, more: number) =>
        Math.round(
          (from + (by + 0.15 + mess(seed + more) * 0.6) * apart) * 10,
        ) / 10
      const [px, py] = [at(x, column, 0), at(y, line, 5)]
      if (isClear(px, py) || isInInn(px, py)) return []
      if (py > shoreAt(px) - 1.4) return []
      return [pine(px, py)]
    }).flat(),
  ).flat()

const lamp = (x: number, y: number): Row => ["lotLamp", x, y, 0.4, 0.4]
const pole = (x: number): Row => ["pole", x, 9.9, 0.4, 0.4]
/** Bays are so wide, from the west on. */
export const BAYS = { x: 29, y: 11.6, width: 2.9, depth: 4.2, many: 19 }
/** A car in one of them, a little askew. */
const parked = (bay: number, faces: Side = "south"): Row => [
  ...(["car", BAYS.x + bay * BAYS.width + 0.5, BAYS.y + 0.2] as const),
  ...([1.9, 3.9, faces] as const),
]

const ROWS: readonly Row[] = [
  // The woods go on where nobody gets
  ["woods", 0, 10.4, 12, 21],
  ["woods", 124, 10.4, 4, 7],
  ["woods", 112, 40.7, 16, 2.2],
  // One that never got away, across all of the highway, and what the police shut it with
  ["trailer", 12, 0.2, 2.8, 6, "east"],
  ["truckCab", 12.2, 6.2, 4.6, 2.6],
  ["barrier", 12.4, 8.8, 0.8, 1.6, "east"],
  ["barrier", 123.1, 0, 0.8, 3.4, "east"],
  ["barrier", 123.1, 3.4, 0.8, 3.5, "east"],
  ["barrier", 123.1, 6.9, 0.8, 3.5, "east"],
  ["patrolCar", 119, 2.6, 1.9, 3.9, "east"],
  // Thickets, which leave few ways to the lot
  ["woods", 22.6, 10.8, 3, 5.6],
  ["woods", 22.6, 20.4, 3, 9.8],
  ["woods", 100.6, 10.8, 3, 3.4],
  ...pinesIn([12.4, 11, 10, 19], 2.3),
  ...pinesIn([103.8, 11, 20, 5], 2.4),
  // Firs right up to the highway, along both its sides, but where ways come down to it
  ...[
    17.6, 20.4, 26, 33.8, 38.4, 41.6, 52.6, 58, 68.4, 73, 75.4, 86, 95, 103,
  ].map((x, i) => pine(x, 0.2 + (i % 3) * 0.2)),
  ...[109.6, 114.8, 120.6].map((x) => pine(x, 0.4)),
  ...[14, 17.4, 23.6, 39.4, 53.4, 69, 102, 104.8, 112.4, 115.6, 119.8].map(
    (x) => pine(x, 10),
  ),
  // What was felled for the inn, long ago
  ["stump", 19.4, 19.6, 0.9, 0.8],
  ["stump", 21.6, 23.4, 0.8, 0.8],
  ["stump", 104.8, 13.6, 0.9, 0.9],
  ["log", 14.8, 24.6, 0.7, 2.4, "east"],
  ["log", 118.4, 11.4, 0.7, 2.6, "east"],
  // The lot
  ...[1, 2, 6, 9, 13, 17].map((bay) =>
    parked(bay, bay % 4 === 1 ? "north" : "south"),
  ),
  ["car", 96, 17.6, 1.9, 3.9, "south"],
  lamp(34.6, 11),
  lamp(57.8, 11),
  lamp(80.8, 11),
  lamp(98.6, 11.4),
  lamp(97.4, 22),
  ["neonSign", SIGN.x, SIGN.y, SIGN.width, SIGN.depth],
  ["machine", 86.6, 18.2, 0.8, 1, "east"],
  // Under the gutter of the manager's room, between its window and the front door
  ["rainBarrel", 86.6, 20.85, 0.75, 0.75, "east"],
  ["trolley", 83, 16.2, 1.4, 0.8],
  ["bench", 91.8, 22.7, 1.8, 0.6, "north"],
  ["bin", 98.6, 16, 0.8, 0.8],
  pole(20),
  pole(42),
  pole(64),
  pole(86),
  pole(108),
  // The clearings
  ["campTent", 18, 21.8, 2.2, 2.6],
  ["suitcases", 21, 25.2, 1, 1],
  ["picnic", 113.8, 11.6, 2, 1.6],
  ["bench", 113.8, 13.8, 2, 0.7],
  ["car", 107, 11.6, 3.9, 1.9, "east"],
]

export const LAKESIDE_THINGS: readonly TownThing[] = ROWS.map(
  ([kind, x, y, width, depth, faces = "south"]) => ({
    ...{ kind, x, y, width, depth, faces },
  }),
)

/** Its places, for the map to be told by, and how much there is to fear in each. */
const LAKESIDE_PLACES: readonly Place[] = [
  { id: "inn", danger: 0, area: piece(26, 10.8, 74.4, 53), at: STARTS[0] },
  {
    ...{ id: "highway", danger: 1, area: piece(12, 0, 112, 10.8) },
    at: { x: 70, y: 5 },
  },
  {
    ...{ id: "westWoods", danger: 2, area: piece(12, 10.8, 14, 27) },
    at: { x: 16, y: 18.4 },
  },
  {
    ...{ id: "eastWoods", danger: 2, area: piece(100.4, 10.8, 23.6, 53) },
    at: { x: 114.5, y: 15.8 },
  },
]

/** Who stands about there, well away from the door. */
const LAKESIDE_POSTS = (
  [
    ["highway", "runner", 40, 5],
    ["westWoods", "runner", 16, 24.6],
    ["westWoods", "spitter", 14.6, 18],
    ["eastWoods", "runner", 112, 15.8],
    ["eastWoods", "spitter", 121, 15.4],
  ] as const
).map(([place, kind, x, y], i) => ({ id: `${place}-${i}`, kind, x, y }))

/** What a plan needs of all this, with its north-west corner there: see plan.ts. */
export const lakesideAt = (corner: Spot) => {
  const put = <T extends Spot>(what: T): T => ({
    ...what,
    ...{ x: what.x + corner.x, y: what.y + corner.y },
  })
  return {
    lakeside: corner,
    ground: LAKESIDE_GROUND.map(put),
    things: LAKESIDE_THINGS.map(put),
    // Upstairs is where the ground floor is, and past the edge there is no map.
    solids: WINGS.filter(({ isUpstairs }) => !isUpstairs).map((wing) =>
      put({ ...wing, width: Math.min(wing.width, EXTENT.width - wing.x) }),
    ),
    water: WATER.map(put),
    places: LAKESIDE_PLACES.map((place) => ({
      ...place,
      ...{ area: put(place.area), at: put(place.at) },
    })),
    posts: LAKESIDE_POSTS.map(put),
    door: put(DOORSTEP),
    starts: STARTS.map(put),
  }
}
