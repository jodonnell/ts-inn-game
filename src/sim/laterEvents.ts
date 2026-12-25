import { startBrokenBed } from "./brokenBed"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { startPriscilla } from "./priscilla"
import { missShoe } from "./shoe"
import { startSleepwalk } from "./sleepwalking"
import { startThief } from "./thief"
import { startToddler } from "./toddler"
import {
  afterFormerGuest,
  byTheCloset,
  stayOn,
  withPriscilla,
} from "./tryingOut"
import { hasUpgrade } from "./upgrades"

/*
 * All that a later day may bring. To add an event, add one entry here, and nothing
 * elsewhere needs to know of it: see pickEvents.ts for what each field says, and how it is
 * picked. What the event does then has a file of its own, and its other numbers are in
 * config/. Saves go by the place of an event in this list, so add new ones at its end, and
 * raise SAVE_VERSION if any other moves.
 *
 * Saturday, which is day 1, has only those that few guests are enough for and that players
 * can cope with so early. The thief and whatever comes at night wait for Sunday.
 */
export const LATER_EVENTS: readonly LaterEvent[] = [
  {
    id: "mouse",
    ...{ weight: 1, fromDay: 1 },
    // While guests are up, to see it
    comes: { from: 9 * 60, to: 18 * 60 },
    dry: true,
    // A cat of the inn keeps it out: see cat.ts.
    start: (world, state, config) =>
      hasUpgrade(state, "cat") ? state : bringMouse(world, state, config),
  },
  {
    id: "sleepwalker",
    ...{ weight: 1, fromDay: 2 },
    // 1:45 to 2:15 AM, so that it is over before the next day begins
    comes: { from: 25 * 60 + 45, to: 26 * 60 + 15 },
    // Both get players out of bed, and show them where to go.
    notWith: ["broken-bed"],
    start: startSleepwalk,
    tryOut: { before: 10, prepare: stayOn, inBed: true },
  },
  {
    id: "toddler",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 18 * 60, to: 19 * 60 + 30 },
    // Each has players run all over the inn in the same evening.
    notWith: ["priscilla"],
    start: startToddler,
    tryOut: { prepare: stayOn },
  },
  {
    id: "broken-bed",
    ...{ weight: 1, fromDay: 2 },
    // At midnight
    comes: { from: 24 * 60, to: 24 * 60 + 1 },
    notWith: ["sleepwalker"],
    start: startBrokenBed,
    tryOut: { before: 10, prepare: stayOn },
  },
  {
    id: "thief",
    ...{ weight: 1, fromDay: 2 },
    comes: { from: 9 * 60, to: 13 * 60 },
    start: startThief,
    tryOut: { prepare: byTheCloset },
  },
  {
    id: "shoe",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 10 * 60, to: 13 * 60 },
    start: missShoe,
    tryOut: { prepare: afterFormerGuest },
  },
  {
    id: "priscilla",
    ...{ weight: 1, fromDay: 1 },
    // Before players can go to bed
    comes: { from: 18 * 60 + 40, to: 19 * 60 + 20 },
    notWith: ["toddler"],
    start: startPriscilla,
    tryOut: { prepare: withPriscilla },
  },
]
