import type { Side, ThingKind, TownThing } from "./kinds"

/* What stands about outside, place by place. */

const FACES = { n: "north", e: "east", s: "south", w: "west" } as const
export type Row = readonly [
  kind: ThingKind,
  x: number,
  y: number,
  width: number,
  depth: number,
  faces?: keyof typeof FACES,
]
export const standing = (rows: readonly Row[]): readonly TownThing[] =>
  rows.map(([kind, x, y, width, depth, faces = "s"]) => ({
    ...{ kind, x, y, width, depth },
    faces: FACES[faces] as Side,
  }))

const row = (
  many: number,
  [kind, x, y, width, depth, faces]: Row,
  byX: number,
  byY = 0,
): readonly Row[] =>
  Array.from(
    { length: many },
    (_, i) => [kind, x + i * byX, y + i * byY, width, depth, faces] as const,
  )
const lamp = (x: number, y: number): Row => ["lamp", x, y, 0.4, 0.4]
const tree = (x: number, y: number): Row => ["tree", x, y, 0.9, 0.9]

const EDGES: readonly Row[] = [
  ["woods", 0, 0, 12, 108],
  ["woods", 124, 0, 4, 108],
  ["woods", 12, 0, 32, 5],
  ["rails", 44, 0, 42, 2],
  ["woods", 86, 0, 38, 3],
  ["canal", 12, 104, 112, 4],
]

const SQUARE: readonly Row[] = [
  ["fountain", 50, 72, 4, 4],
  // Half a street party: one long table, laid for forty, and it has been left
  ["longTable", 43.4, 66, 1.2, 7, "e"],
  ["longTable", 43.4, 74.4, 1.2, 7, "e"],
  ["stall", 57.4, 66, 3, 1.8],
  ["stall", 57.6, 79.6, 3, 1.8],
  ["barrels", 61.4, 66, 1.4, 1.4],
  ["bench", 48.2, 69.6, 2, 0.7],
  ["bench", 53.8, 69.6, 2, 0.7],
  ["bench", 50.8, 78, 2, 0.7],
  ["booth", 62, 74, 1.1, 1.1],
  ["postbox", 41.2, 63, 0.7, 0.7],
  ["kiosk", 47, 81, 2.6, 2.4],
  tree(46.6, 65.4),
  tree(56, 74),
  tree(46.4, 77),
  tree(59.4, 72.4),
  lamp(48, 63.4),
  lamp(56, 63.4),
  lamp(41.4, 73.6),
  lamp(41.4, 82.4),
  lamp(55.6, 80.6),
  lamp(62.6, 78.2),
  lamp(63.2, 70),
  ["suitcases", 54.6, 77, 1.4, 1],
  ["pram", 49.4, 66.6, 1, 0.7],
]

const INN_STREET: readonly Row[] = [
  ["bus", 68, 82.4, 7.4, 2.4, "s"],
  ["suitcases", 76.4, 83.4, 1.4, 1],
  ["post", 66.6, 84.4, 0.4, 0.4],
  lamp(66, 79),
  lamp(78.4, 79),
  lamp(88.6, 79),
  lamp(94, 79),
  lamp(102.6, 79),
  lamp(80, 85.2),
  lamp(92, 85.2),
  ["bench", 97, 78.4, 2, 0.7],
  ["flowerbed", 86, 78, 2, 0.8],
  ["flowerbed", 95, 78, 1.8, 0.8],
  ["car", 96, 83.2, 3.8, 1.8, "e"],
  ["hedge", 64, 86, 4, 1],
  ["hedge", 71, 86, 14, 1],
  ["hedge", 88, 86, 10, 1],
  ["postbox", 80.6, 78.8, 0.7, 0.7],
  ["bin", 75.6, 78.2, 0.7, 0.7],
]

/** The alley between the chemist and the inn, and the lane behind them */
const LANE: readonly Row[] = [
  ["bin", 82.6, 68, 0.9, 0.9],
  ["bin", 82.6, 69.2, 0.9, 0.9],
  ["crates", 82, 72.6, 1.8, 1.6],
  lamp(83.2, 76.4),
  lamp(78.6, 66.4),
  lamp(101, 66.4),
  ["sofa", 86, 65.2, 2.2, 0.8],
  ["bin", 90, 65.1, 0.8, 0.8],
  ["bin", 91, 65.1, 0.8, 0.8],
  ["crates", 70, 65.6, 2, 1.4],
  ["barrow", 95, 62.2, 1.4, 0.8],
  lamp(83.4, 62.1),
  // A yard with a dog, that nobody gets into
  ["fence", 93, 61.7, 10.4, 0.3],
  ["fence", 93, 53, 10.4, 0.3],
  ["fence", 103.1, 53.3, 0.3, 8.4],
  ["shed", 94, 54, 3, 2.6],
  tree(100, 56),
  ["crates", 101, 70, 1.6, 1.6],
  ["tyres", 102.2, 74, 1.2, 1.2],
]

const PARK: readonly Row[] = [
  ["hedge", 42, 87, 9, 1],
  ["hedge", 57, 87, 9, 1],
  ["hedge", 42, 88, 1, 4],
  ["hedge", 42, 95, 1, 3],
  ["hedge", 42, 98, 9, 1],
  ["hedge", 57, 98, 9, 1],
  // The bandstand's roof stands on six posts
  ["bandstandPost", 50.6, 91, 0.3, 0.3],
  ["bandstandPost", 53.8, 90.4, 0.3, 0.3],
  ["bandstandPost", 57, 91, 0.3, 0.3],
  ["bandstandPost", 50.6, 95.4, 0.3, 0.3],
  ["bandstandPost", 53.8, 96, 0.3, 0.3],
  ["bandstandPost", 57, 95.4, 0.3, 0.3],
  ["musicStands", 52.6, 92, 3, 1],
  ["picnic", 45.4, 89.4, 1.8, 1.4],
  // For two, with a ring box on it
  ["table", 61, 90, 1, 1],
  ["bench", 46, 96.6, 2, 0.7],
  ["bench", 59.6, 96.6, 2, 0.7],
  tree(44.6, 96),
  tree(48.4, 88.8),
  tree(63.8, 88.8),
  tree(63.4, 95.6),
  lamp(51, 88.8),
  lamp(57.6, 97),
  lamp(44, 94),
]

const LIDO: readonly Row[] = [
  ["railing", 68, 87, 3, 0.3],
  ["railing", 71, 87.8, 0.3, 11.2],
  ["pool", 74, 90.6, 14, 5.6],
  ...row(5, ["lounger", 73.6, 88, 0.9, 1.9], 1.9),
  ...row(3, ["lounger", 84.6, 88, 0.9, 1.9], 1.9),
  ["shed", 91.4, 88, 5, 2.4],
  ["kiosk", 92, 95, 2.6, 2.4],
  ["table", 89.4, 96.4, 1, 1],
  ["board", 89.6, 92, 1.4, 1.6, "w"],
  ["hedge", 73, 98, 8, 1],
  ["hedge", 84, 98, 14, 1],
  ["hedge", 98, 86, 1, 4],
  ["hedge", 98, 93, 1, 6],
  lamp(72.2, 96.8),
  lamp(90.4, 88.8),
  // The one who stayed
  ["deckchairHouse", 100, 93.4, 3, 2.6],
]

const PETROL: readonly Row[] = [
  ["pump", 110, 86, 0.8, 1.2, "e"],
  ["pump", 110, 89, 0.8, 1.2, "e"],
  ["pump", 116.4, 86, 0.8, 1.2, "e"],
  ["pump", 116.4, 89, 0.8, 1.2, "e"],
  ["pillar", 110.2, 84.4, 0.5, 0.5],
  ["pillar", 110.2, 91.4, 0.5, 0.5],
  ["pillar", 116.6, 84.4, 0.5, 0.5],
  ["pillar", 116.6, 91.4, 0.5, 0.5],
  ["car", 112.6, 86, 1.9, 3.9, "n"],
  ["tyres", 122, 78.6, 1.4, 1.4],
  ["machine", 122.4, 76.2, 1.2, 0.9],
  ["van", 119.6, 92.6, 2.2, 4.4],
  // The road out, which is shut
  ["barricade", 104, 97.4, 6, 0.9],
  ["barricade", 114, 97.4, 5, 0.9],
  lamp(105, 80),
  lamp(121, 84),
  lamp(106, 95),
  ["post", 122.6, 88, 0.7, 0.7],
]

const LONG_STREET: readonly Row[] = [
  lamp(48.3, 34),
  lamp(55, 39.4),
  lamp(48.3, 47),
  lamp(55, 49),
  ["car", 52.6, 33.6, 1.9, 3.9, "n"],
  ["car", 49.6, 40, 1.9, 3.9, "s"],
  ["suitcases", 52, 41.6, 1, 1],
  ["bin", 48.3, 45.4, 0.7, 0.7],
  // What is lent out before the hardware shop
  ["barrow", 48.2, 50.2, 0.8, 1.4],
  ["ladder", 48, 60.8, 0.5, 1],
  ["postbox", 55.1, 56, 0.7, 0.7],
  ["tree", 55.2, 31.8, 0.9, 0.9],
  ["bin", 57, 43, 0.8, 0.8],
]

const ROW: readonly Row[] = [
  lamp(58.6, 45.6),
  lamp(78.6, 45.6),
  lamp(84, 51.8),
  lamp(98, 45.6),
  lamp(70, 52),
  ["bench", 80.4, 51.9, 2, 0.7],
  ["ticketGate", 67.8, 47.2, 0.3, 1.6],
  ["ticketGate", 71.6, 47.2, 0.3, 1.6],
  ["van", 86, 46, 4.4, 2.2, "e"],
  // The car park
  ["car", 79.4, 32.4, 1.9, 3.9, "s"],
  ["car", 82.6, 32.6, 1.9, 3.9, "s"],
  ["car", 88.4, 32.4, 1.9, 3.9, "s"],
  ["car", 80, 39.6, 1.9, 3.9, "n"],
  ["trolley", 84.6, 40.8, 1.4, 0.9],
  ["trolley", 86.8, 38.6, 0.9, 1.4],
  lamp(85, 38),
]

const FAIR_LANE: readonly Row[] = [
  lamp(104.3, 48),
  lamp(111.2, 40),
  lamp(104.3, 58),
  lamp(111.2, 64),
  lamp(104.3, 72),
  ["car", 108.4, 53, 1.9, 3.9, "n"],
  ["hedge", 112, 32, 1, 9.6],
  ["hedge", 113, 32, 11, 1],
  ["hedge", 112, 45, 1, 11],
  ["fence", 112, 59, 0.3, 6.4],
  ["shed", 119, 59.4, 3, 2.4],
  ["flowerbed", 114.2, 60, 4, 1.2],
  ["flowerbed", 114.2, 62.6, 4, 1.2],
  tree(121.6, 45.4),
  tree(113.8, 38),
  ["bin", 104.4, 62, 0.8, 0.8],
]

const CHURCH: readonly Row[] = [
  ["statue", 39, 66.4, 1, 1],
  ["bench", 38.4, 74.2, 0.7, 2, "e"],
  lamp(39.4, 78),
  lamp(28, 83.4),
  lamp(18.2, 78),
  tree(22, 81.6),
  tree(34, 81.4),
  ["barrow", 30.6, 77.6, 1.4, 0.8],
]

const CEMETERY: readonly Row[] = [
  ["lowWall", 18, 84.4, 9, 0.5],
  ["lowWall", 30, 84.4, 10, 0.5],
  ["lowWall", 39.5, 84.9, 0.5, 6],
  ["lowWall", 39.5, 93.6, 0.5, 5.4],
  ["lowWall", 18, 98.5, 9, 0.5],
  ["lowWall", 30, 98.5, 9.5, 0.5],
  ["mausoleum", 34.4, 85.6, 3.4, 3],
  ...row(4, ["gravestone", 19.4, 86.8, 0.9, 0.4], 1.9),
  ...row(3, ["gravestone", 19.8, 89, 0.9, 0.4], 2.2),
  ...row(4, ["gravestone", 19.4, 94.8, 0.9, 0.4], 1.9),
  ...row(3, ["gravestone", 20, 97, 0.9, 0.4], 2.1),
  ...row(3, ["gravestone", 32, 94.8, 0.9, 0.4], 2),
  ["gravestone", 31.4, 89, 0.9, 0.4],
  ["tomb", 32, 96.4, 2.4, 1.2],
  // One of them is dug, and lit from inside
  ["hole", 36.2, 96, 1.2, 1.9],
  tree(25.4, 92),
  tree(38, 90),
  lamp(26.4, 86),
  lamp(30.4, 96),
]

const SCHOOL: readonly Row[] = [
  lamp(24, 43.4),
  lamp(38.6, 48.4),
  ["bin", 31, 43.4, 0.8, 0.8],
  ["fence", 18, 49, 8, 0.3],
  ["fence", 29, 49, 7.4, 0.3],
  ["fence", 18, 62, 11, 0.3],
  ["fence", 31, 62, 6, 0.3],
  ["fence", 18, 49.3, 0.3, 5.7],
  ["fence", 18, 57.4, 0.3, 4.6],
  ["slide", 20.4, 51, 3, 1.4, "e"],
  ["roundabout", 21, 57, 2, 2],
  ["seesaw", 27, 58.6, 3, 0.6],
  ["sandpit", 30.6, 51.6, 3.4, 2.8],
  ["bench", 25, 60.6, 2, 0.7],
  tree(34.6, 60),
  lamp(26, 54),
]

const CHURCH_LANE: readonly Row[] = [
  lamp(17.2, 36),
  lamp(17.2, 47),
  lamp(12.4, 60),
  lamp(17.2, 70),
  lamp(12.4, 88),
  ["car", 12.6, 40, 1.9, 3.9, "s"],
  ["crates", 12.4, 53, 1.8, 1.6],
  ["bench", 12.4, 73, 0.7, 2, "e"],
  ["suitcases", 15.6, 65.4, 1, 1.4],
]

const AVENUE: readonly Row[] = [
  lamp(18, 23.4),
  lamp(38, 30.6),
  lamp(48, 23.4),
  lamp(62, 30.6),
  lamp(76, 23.4),
  lamp(90, 30.6),
  lamp(108, 23.4),
  lamp(120, 30.6),
  ["car", 24, 27.6, 3.9, 1.9, "e"],
  ["van", 66, 24.6, 4.4, 2.2, "e"],
  ["car", 96, 27.4, 3.9, 1.9, "w"],
  ["barricade", 72.4, 28, 4, 0.9],
  ["suitcases", 42.6, 25.6, 1.4, 1],
  ["suitcases", 45, 28.4, 1, 1],
  ["trolley", 57.6, 26, 1.4, 0.9],
  ["pram", 34.4, 26.6, 1, 0.7],
  ["bin", 82, 23, 0.8, 0.8],
  tree(30, 30.6),
  tree(54, 23),
  tree(82, 30.6),
  tree(100, 30.6),
]

const STATION: readonly Row[] = [
  ["train", 47, 2, 32, 2.7],
  ["bench", 51, 8.2, 2, 0.7],
  ["bench", 70, 8.2, 2, 0.7],
  ["trolley", 58, 7.6, 1.4, 0.9],
  ["suitcases", 66.6, 5.4, 1.4, 1],
  ["suitcases", 55.4, 5.6, 1, 1],
  lamp(48.4, 5.2),
  lamp(63, 5.2),
  lamp(77, 5.2),
  // The taxis have waited since that evening
  ["car", 60, 19.8, 3.9, 1.9, "w"],
  ["car", 64.6, 19.8, 3.9, 1.9, "w"],
  ["fence", 81, 4.6, 0.3, 14],
  lamp(54.4, 20),
  lamp(72, 20),
]

const HOTEL: readonly Row[] = [
  ["pillar", 25, 19.2, 0.6, 0.6],
  ["pillar", 29.4, 19.2, 0.6, 0.6],
  ["trolley", 31, 20, 1.4, 0.9],
  ["trolley", 22.6, 20.4, 1.4, 0.9],
  ["statue", 17, 20.4, 1.1, 1.1],
  ["statue", 36.6, 20.4, 1.1, 1.1],
  ["suitcases", 33.4, 21, 1.4, 1],
  lamp(24, 22.2),
  lamp(31, 22.2),
  ["crates", 44.6, 7, 1.8, 1.6],
  ["bin", 46.6, 11, 0.9, 0.9],
  ["bin", 46.6, 12.2, 0.9, 0.9],
  lamp(41.4, 14),
]

const FAIR: readonly Row[] = [
  ["fence", 84, 22.4, 11.8, 0.3],
  ["fence", 101.2, 22.4, 20.8, 0.3],
  ["post", 95.8, 22.2, 0.6, 0.6],
  ["post", 100.6, 22.2, 0.6, 0.6],
  ["wheel", 105, 5, 12, 2.4],
  ["carousel", 96, 11, 6, 6],
  ["tent", 86, 12, 5, 4.6],
  ["caravan", 86, 5.4, 4.4, 2.2, "s"],
  ["stall", 105, 11.6, 3.4, 1.8],
  ["stall", 109.6, 11.6, 3.4, 1.8],
  ["stall", 114.2, 11.6, 3.4, 1.8],
  ["swingboat", 107, 16.6, 6, 2.2],
  ["kiosk", 91, 19, 2.6, 2.4],
  ["generator", 119.6, 8, 1.8, 1.4],
  ["crates", 119.4, 17.6, 1.8, 1.6],
  ["bench", 116, 20.4, 2, 0.7],
  ["suitcases", 103.4, 18.6, 1, 1],
  lamp(94, 20.4),
  lamp(103.4, 13),
  lamp(118.6, 14.4),
]

const TOWPATH: readonly Row[] = [
  ["pram", 53, 101.8, 1, 0.7],
  ["bench", 34, 102.8, 2, 0.7, "n"],
  ["bench", 78, 102.8, 2, 0.7, "n"],
  lamp(24, 103),
  lamp(46, 103),
  lamp(66, 103),
  lamp(88, 103),
  lamp(112, 103),
  ["crates", 104.4, 99.6, 1.8, 1.6],
  tree(16, 102.4),
]

export const OUTSIDE: readonly TownThing[] = standing(
  [
    ...[EDGES, SQUARE, INN_STREET, LANE, PARK, LIDO, PETROL, LONG_STREET],
    ...[ROW, FAIR_LANE, CHURCH, CEMETERY, SCHOOL, CHURCH_LANE, AVENUE],
    ...[STATION, HOTEL, FAIR, TOWPATH],
  ].flat(),
)
