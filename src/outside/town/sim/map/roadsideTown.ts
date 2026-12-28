import { AMBULANCE_PART } from "./ambulance"
import { DINER_PART } from "./diner"
import { FOREST, forestWith } from "./forest"
import { STATION_PART } from "./gasStation"
import type { Piece } from "./kinds"
import { LOGGERS_PART } from "./loggers"
import { WORKSHOP_PART } from "./workshop"
import { partAt, type Part } from "./part"
import type { Plan } from "./plan"

/*
 * What there is north of the highway: a forest, and in it, each by itself in its clearing, the
 * diner, further down the road the gas station, and a workshop on the way to them. From one of them
 * one sees the light of the other through the trees. An ambulance is stuck in a clearing beyond the
 * diner, and loggers lived beyond that. Another place is one more part, with a clearing of its own.
 */

export const DINER_AT = { x: 27, y: 0 }
const STATION_AT = { x: 61, y: 14 }
const AMBULANCE_AT = { x: 8, y: 9 }
/** South of the ambulance, as far as one gets */
const LOGGERS_AT = { x: 3, y: 26 }
/** Between the way down from the diner and the logging road */
const WORKSHOP_AT = { x: 67, y: 41 }
const CLEARINGS: readonly Piece[] = [
  { ...AMBULANCE_AT, width: 15, depth: 12 },
  { ...LOGGERS_AT, width: 20, depth: 20 },
  { x: 31, y: 8.6, width: 26, depth: 28 },
  { x: 97.4, y: 21.6, width: 24.2, depth: 30.4 },
  { x: 67.2, y: 42.2, width: 8.8, depth: 9 },
]

const parts: readonly Part[] = [
  partAt(DINER_AT, DINER_PART),
  partAt(STATION_AT, STATION_PART),
  partAt(AMBULANCE_AT, AMBULANCE_PART),
  partAt(LOGGERS_AT, LOGGERS_PART),
  partAt(WORKSHOP_AT, WORKSHOP_PART),
  forestWith(CLEARINGS),
]
/** What lies in things of them, by the ids of these. */
const lying = (of: (part: Part) => Part["always"]) =>
  Object.fromEntries(
    parts.flatMap((part) =>
      (of(part) ?? []).map(({ of: { kind, x, y }, what }) => [
        `${kind} ${x} ${y}`,
        what,
      ]),
    ),
  )
const all = <T>(of: (part: Part) => readonly T[]) => parts.flatMap(of)

export const NORTH_OF_HIGHWAY = {
  size: FOREST,
  houses: all(({ houses }) => houses),
  things: all(({ things }) => things),
  places: all(({ places }) => places),
  posts: all(({ posts }) => posts),
  // The clearings lie over the forest's floor.
  ground: parts.toReversed().flatMap(({ ground }) => ground),
  always: lying(({ always }) => always),
  whenNeeded: lying(({ whenNeeded }) => whenNeeded),
  vaults: parts.flatMap(({ vaults = [] }) => vaults),
  people: Object.assign(
    {},
    ...parts.map(({ people }) => people),
  ) as Plan["people"],
}
