import type { Bar, Side, ThingKind } from "./kinds"

/* The doors and ways that are shut on some nights. Of those with the same `either`, one at most is. */

const bar = (
  either: string,
  id: string,
  kind: ThingKind,
  [x, y, width, depth]: readonly [number, number, number, number],
  faces: Side = "south",
): Bar => ({ id, either, thing: { kind, x, y, width, depth, faces } })

export const BARS: readonly Bar[] = [
  bar("bakery", "bakery back", "boards", [63, 53, 2, 0.16]),
  bar("bakery", "wash back", "boards", [74, 53, 2, 0.16]),
  bar("chemist", "chemist side", "boards", [77.84, 68, 0.16, 2], "east"),
  bar("chemist", "alley", "barricade", [78, 74.6, 6, 0.9]),
  bar("hardware", "hardware back", "boards", [37, 58, 0.16, 2], "east"),
  bar("hardware", "row", "barricade", [92, 45, 0.9, 8], "east"),
  bar("church", "vestry", "boards", [21, 76.84, 2, 0.16]),
  bar("church", "church lane", "barricade", [12, 62, 6, 0.9]),
  bar("school", "school back", "boards", [36, 32, 2, 0.16]),
  bar("school", "cinema side", "boards", [58, 34, 0.16, 2], "east"),
  bar("station", "station side", "boards", [77.84, 13, 0.16, 2], "east"),
  bar("station", "hotel back", "boards", [40.84, 8, 0.16, 2], "east"),
  bar("ways", "long street", "barricade", [49, 37.8, 6.4, 0.9]),
  bar("ways", "fair lane", "barricade", [104, 43, 7, 0.9]),
  bar("petrol", "petrol side", "boards", [113, 68, 0.16, 2], "east"),
  bar("petrol", "highway", "barricade", [70, 99, 0.9, 10.6], "east"),
]
