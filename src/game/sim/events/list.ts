import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { fever } from "./fever"
import { filter } from "./filter"
import { halloway } from "./halloway"
import { hose } from "./hose"
import { noDiner } from "./noDiner"
import { noMask } from "./noMask"
import { onlyOne } from "./onlyOne"
import { oneTooMany } from "./oneTooMany"
import { ownAir } from "./ownAir"
import { pantry } from "./pantry"
import { receipt } from "./receipt"
import type { TownEvent } from "./townEvent"
import { twoGroups } from "./twoGroups"
import { vote } from "./vote"
import { walkAlong } from "./walkAlong"
import { wentOut } from "./wentOut"

/*
 * All that a day may bring in a game with a town: what the inn has by itself, and what
 * needs the world around the inn. To add one, add it here, with what it does in a file of its
 * own and its numbers in numbers.ts.
 */

/** Those that only a game with a town has. */
export const NEW_EVENTS: readonly TownEvent[] = [
  twoGroups,
  noMask,
  hose,
  wentOut,
  pantry,
  filter,
  fever,
  halloway,
  onlyOne,
  receipt,
  noDiner,
  ownAir,
  vote,
  walkAlong,
  oneTooMany,
]

export const TOWN_EVENTS: readonly TownEvent[] = [
  ...LATER_EVENTS,
  ...NEW_EVENTS,
]
