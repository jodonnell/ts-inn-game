import { EARLY_GUEST } from "./arrivals"
import { awaitBat } from "./bat"
import { chilled, COLD } from "./cold"
import { awaitDog, readyForDog } from "./dog"
import { bringEarly, lastDayOfAll } from "./earlyGuest"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { sendSkunk } from "./skunk"
import { awaitTwoToGo, withEveryRoomTaken } from "./twoSingers"
import { hasUpgrade } from "./upgrades"

/*
 * All that a later day may bring. To add an event, add one entry here, and nothing
 * elsewhere needs to know of it: see pickEvents.ts for what each field says, and how it is
 * picked. What the event does then has a file of its own, and its other numbers are in
 * config/. Saves go by the place of an event in this list, so add new ones at its end, and
 * raise SAVE_VERSION if any other moves.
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
    // They come home, and sing, only on the morning after.
    id: "two-singers",
    ...{ weight: 1, fromDay: 1 },
    // Before anybody goes to bed
    comes: { from: 19 * 60, to: 20 * 60 },
    dry: true,
    start: awaitTwoToGo,
    tryOut: { prepare: withEveryRoomTaken },
  },
  {
    id: EARLY_GUEST,
    // On Saturday, which is day 1, nothing comes before noon.
    ...{ weight: 1, fromDay: 2 },
    // Always at 7:30 AM, hours before anybody has checked out
    comes: { from: 7 * 60 + 30, to: 7 * 60 + 31 },
    dry: true,
    start: bringEarly,
    tryOut: { prepare: lastDayOfAll },
  },
  {
    id: COLD,
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 15 * 60, to: 16 * 60 },
    // It snows all the while.
    dry: true,
    // By a good fire nobody is in their room, to go out from or to flee.
    notWith: ["two-singers", "bat"],
    start: chilled,
  },
  {
    // It comes once somebody is in their room.
    id: "bat",
    ...{ weight: 1, fromDay: 1 },
    // As it gets dark, with a while to go until players can go to bed at 8 PM
    comes: { from: 18 * 60 + 30, to: 19 * 60 + 30 },
    dry: true,
    start: awaitBat,
  },
  {
    // He comes with the next new guest, for as many nights as they stay.
    id: "dog",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 9 * 60, to: 13 * 60 },
    start: awaitDog,
    tryOut: { before: 5, prepare: readyForDog },
  },
  {
    id: "skunk",
    ...{ weight: 1, fromDay: 1 },
    // While people come and go by the front door, and hours before it has had enough
    comes: { from: 8 * 60, to: 15 * 60 },
    dry: true,
    // One animal at that door is plenty.
    notWith: ["dog"],
    start: sendSkunk,
  },
]
