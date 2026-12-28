import { DINER_PART } from "./diner"
import { FOREST, forestWith } from "./forest"
import { STATION_PART } from "./gasStation"
import type { Piece } from "./kinds"
import { WORKSHOP_PART } from "./workshop"
import { partAt, type Part } from "./part"
import type { Plan } from "./plan"

/*
 * What there is north of the highway: a forest, and in it, each by itself in its clearing, the
 * diner, further down the road the gas station, and a workshop on the way to them. From one of them one sees the light of the
 * other through the trees. Another place is one more part, with a clearing of its own.
 */

export const DINER_AT = { x: 27, y: 0 }
const STATION_AT = { x: 61, y: 14 }
/** Between the way down from the diner and the logging road */
const WORKSHOP_AT = { x: 67, y: 41 }
const CLEARINGS: readonly Piece[] = [
  { x: 31, y: 8.6, width: 26, depth: 28 },
  { x: 97.4, y: 21.6, width: 24.2, depth: 30.4 },
  { x: 67.2, y: 42.2, width: 8.8, depth: 9 },
]

const parts: readonly Part[] = [
  partAt(DINER_AT, DINER_PART),
  partAt(STATION_AT, STATION_PART),
  partAt(WORKSHOP_AT, WORKSHOP_PART),
  forestWith(CLEARINGS),
]
const all = <T>(of: (part: Part) => readonly T[]) => parts.flatMap(of)

export const NORTH_OF_HIGHWAY = {
  size: FOREST,
  houses: all(({ houses }) => houses),
  things: all(({ things }) => things),
  places: all(({ places }) => places),
  posts: all(({ posts }) => posts),
  // The clearings lie over the forest's floor.
  ground: parts.toReversed().flatMap(({ ground }) => ground),
  always: Object.fromEntries(
    parts.flatMap(({ always = [] }) =>
      always.map(({ of: { kind, x, y }, what }) => [`${kind} ${x} ${y}`, what]),
    ),
  ),
  vaults: parts.flatMap(({ vaults = [] }) => vaults),
  people: Object.assign(
    {},
    ...parts.map(({ people }) => people),
  ) as Plan["people"],
}
