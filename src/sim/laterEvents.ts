import { startFoam } from "./foam"
import { startGeyser } from "./geyser"
import { startHotWater } from "./hotWater"
import { startLeaks } from "./leaks"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { stayOn } from "./stayingOn"
import { startRing } from "./stepRing"
import { hasUpgrade } from "./upgrades"
import { setWasherOff } from "./walkingWasher"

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
    id: "geyser",
    ...{ weight: 1, fromDay: 1 },
    // So that it is over by 8 PM, before anybody goes to bed
    comes: { from: 9 * 60, to: 16 * 60 },
    dry: true,
    start: startGeyser,
  },
  {
    id: "ring",
    ...{ weight: 1, fromDay: 1 },
    // From then on, once a guest is in their room: see config/ring.ts for until when
    comes: { from: 9 * 60, to: 16 * 60 },
    // Both have somebody plunge in a bathroom.
    notWith: ["geyser"],
    start: startRing,
  },
  {
    id: "hot-water",
    ...{ weight: 1, fromDay: 1 },
    // Once work is over, and before players can go to bed
    comes: { from: 18 * 60, to: 18 * 60 + 45 },
    // Nobody showers in a flooded bathroom.
    notWith: ["geyser"],
    start: startHotWater,
    tryOut: { prepare: stayOn },
  },
  {
    id: "foam",
    ...{ weight: 1, fromDay: 1 },
    // While guests come and go, and for it to be gone by itself before bed
    comes: { from: 9 * 60 + 30, to: 13 * 60 },
    start: startFoam,
  },
  {
    id: "walking-washer",
    ...{ weight: 1, fromDay: 1 },
    // Players are up by then, and many guests still sleep.
    comes: { from: 6 * 60 + 30, to: 8 * 60 + 30 },
    // Both need the washer.
    notWith: ["foam"],
    start: setWasherOff,
    tryOut: { prepare: stayOn },
  },
  {
    id: "roof-leaks",
    ...{ weight: 1, fromDay: 1 },
    // Once it rains as hard as it will, and long before that is over
    comes: { inRain: { from: 45, to: 90 } },
    start: startLeaks,
  },
]
