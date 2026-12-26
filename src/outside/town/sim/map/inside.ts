import type { TownThing } from "./kinds"
import { standing, type Row } from "./things"

/* What stands in the houses. */

const BAKERY: readonly Row[] = [
  ["counter", 57.4, 59, 5.4, 0.8],
  ["shelf", 60.4, 57.4, 1.6, 0.6],
  ["shelf", 62.6, 57.4, 2, 0.6],
  ["oven", 56.4, 53.4, 2.4, 1.2],
  ["table", 56.4, 55.6, 1.4, 1.1],
  ["sack", 64.4, 55.8, 1.2, 0.9],
  ["till", 64.6, 59.2, 0.7, 0.7],
  ["shelf", 60.4, 53.4, 2.2, 0.6],
]
const CHEMIST: readonly Row[] = [
  ["counter", 66.4, 73.6, 4, 0.8],
  ["shelf", 70.4, 71.4, 2.4, 0.6],
  ["shelf", 73.6, 71.4, 2.4, 0.6],
  ["shelf", 75.4, 74.2, 1.4, 1.4],
  ["shelf", 66.4, 67.4, 2.6, 0.6],
  ["table", 71.6, 67.6, 2, 1],
  ["shelf", 74.8, 67.4, 2, 0.6],
  ["till", 66.4, 75.4, 0.7, 0.7],
]
const WASH: readonly Row[] = [
  ["washer", 72.4, 56.4, 5.6, 1],
  ["dryer", 81.6, 57.6, 1, 2.4, "w"],
  ["bench", 74, 59.4, 3, 0.7],
  ["shelf", 77, 53.4, 3, 0.6],
  ["machine", 72.4, 60.4, 0.9, 0.9],
  ["basket", 80.6, 53.6, 1.4, 1],
]
const UNDERTAKER: readonly Row[] = [
  ["coffin", 86, 53.6, 2.2, 0.9],
  ["coffin", 86, 55.4, 2.2, 0.9],
  ["coffin", 84, 59.6, 0.9, 2, "e"],
  ["cupboard", 90.6, 53.4, 2, 0.6],
  ["desk", 89.6, 58.8, 1.8, 0.8],
]
const HARDWARE: readonly Row[] = [
  ["counter", 42, 59.4, 3.6, 0.8],
  ["shelf", 41.6, 50.4, 5.4, 0.6],
  ["shelf", 43, 53, 3.2, 0.7],
  ["barrels", 46.2, 60.2, 1.2, 1.2],
  ["shelf", 37.4, 50.4, 0.7, 4, "e"],
  ["table", 37.6, 56.2, 1.6, 1.1],
  ["crates", 37.4, 60.4, 1.6, 1.2],
]
const CHURCH: readonly Row[] = [
  ["altar", 24.6, 69.6, 1.2, 2.6, "e"],
  ...[27.4, 29.4, 31.4, 33.4].flatMap((x): Row[] => [
    ["pew", x, 73, 0.7, 2.8, "w"],
    ...(x < 33 ? [["pew", x, 66, 0.7, 2.8, "w"] as Row] : []),
  ]),
  ["font", 35.4, 74.6, 1, 1],
  ["organ", 20.4, 64.4, 2.6, 1.2],
  ["wardrobe", 20.4, 70, 0.8, 2, "e"],
  ["cupboard", 35, 64.6, 1.6, 0.6],
  ["crates", 33.6, 66.4, 1, 1],
  ["counter", 36.8, 68.6, 0.8, 1.2, "w"],
]
const SCHOOL: readonly Row[] = [
  ...[19.6, 22, 24.4].flatMap((x): Row[] => [
    ["table", x, 33.9, 1.2, 0.8],
    ["table", x, 35.6, 1.2, 0.7],
  ]),
  ["desk", 20.6, 32.6, 2, 0.8],
  ["bookcase", 26.4, 32.4, 1.8, 0.6],
  ...[30.4, 32.6].flatMap((x): Row[] => [["table", x, 35, 1.2, 0.8]]),
  ["piano", 30.6, 32.6, 2, 0.9],
  ["wardrobe", 18.4, 39.4, 0.7, 2.4, "e"],
  ["bench", 24, 38.4, 2.4, 0.6],
  ["wardrobe", 30.6, 38.4, 3, 0.6],
  ["cage", 38.4, 40, 1, 0.8],
]
const CINEMA: readonly Row[] = [
  ["screen", 61, 31.4, 13, 0.5],
  ...[34, 35.6, 37.2].flatMap((y): Row[] => [
    ["seats", 62, y, 4.4, 0.8, "n"],
    ["seats", 68.4, y, 4.4, 0.8, "n"],
  ]),
  ["popcorn", 61, 42, 2.6, 1],
  ["counter", 63.8, 42, 2.2, 1],
  ["table", 74.6, 40.6, 1.4, 1.2],
  ["shelf", 76.6, 42, 0.9, 2.2, "w"],
  ["crates", 73.6, 43.6, 1.2, 1],
  ["sofa", 58.4, 42.4, 0.9, 2, "e"],
]
const PETROL: readonly Row[] = [
  ["counter", 120, 72.4, 3, 0.8],
  ["shelf", 114.6, 72, 2.6, 0.8],
  ["shelf", 113.4, 70.4, 3.4, 0.6],
  ["machine", 122.6, 70.5, 1, 0.9],
  ["cot", 117.6, 66.6, 2.2, 1],
  ["fridge", 121.4, 66.4, 1, 0.8],
  ["till", 118.8, 72.4, 0.7, 0.7],
]
const STATION: readonly Row[] = [
  ["bench", 49, 9.6, 3, 0.7],
  ["bench", 49, 12, 3, 0.7],
  ["bench", 49, 15.6, 3, 0.7],
  ["oven", 53.2, 9.5, 1.2, 1.2],
  ["ticketGate", 60, 11.6, 0.3, 1.8],
  ["ticketGate", 63.4, 11.6, 0.3, 1.8],
  ["ticketGate", 66.8, 11.6, 0.3, 1.8],
  ["kiosk", 57.6, 9.5, 2, 1.6],
  ["reception", 72.4, 11.6, 3.4, 0.9],
  ["shelf", 72.4, 9.4, 4.6, 0.7],
  ["suitcases", 63, 16, 1.4, 1],
  ["suitcases", 74, 16.6, 2.4, 1.2],
  ["machine", 69.8, 9.5, 0.9, 0.9],
]
const HOTEL: readonly Row[] = [
  ["reception", 25.6, 8.4, 4.2, 1],
  ["stairs", 22.6, 5.4, 2.6, 2],
  ["stairs", 30.2, 5.4, 2.5, 2],
  ["sofa", 22.6, 10.6, 0.9, 2.2, "e"],
  ["pillar", 25, 12, 0.6, 0.6],
  ["pillar", 29.4, 12, 0.6, 0.6],
  ["trolley", 31, 16.4, 1.4, 0.9],
  ["piano", 35.4, 11.2, 2, 1.2],
  ["counter", 39.2, 13, 0.9, 4, "w"],
  ["table", 34.6, 14.8, 1, 1],
  ["table", 15.4, 12, 1.4, 1.2],
  ["table", 18.6, 12, 1.4, 1.2],
  ["table", 15.4, 15.4, 1.4, 1.2],
  ["table", 18.6, 15.4, 1.4, 1.2],
  ["oven", 14.6, 5.4, 2.4, 1],
  ["fridge", 18.4, 5.4, 1, 0.8],
  ["cupboard", 20, 5.4, 1.6, 0.6],
  ["bed", 34, 5.6, 1.4, 2],
  ["wardrobe", 36.6, 5.4, 1.8, 0.7],
]

export const INSIDE: readonly TownThing[] = standing(
  [
    ...[BAKERY, CHEMIST, WASH, UNDERTAKER, HARDWARE, CHURCH],
    ...[SCHOOL, CINEMA, PETROL, STATION, HOTEL],
  ].flat(),
)
