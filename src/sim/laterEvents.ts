import { startGeyser } from "./geyser"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { hasUpgrade } from "./upgrades"

/*
 * All that a later day may bring. To add an event, add one entry here, and nothing
 * elsewhere needs to know of it: see pickEvents.ts for what each field says, and how it is
 * picked. What the event does then has a file of its own, and its other numbers are in
 * config/.
 */
export const LATER_EVENTS: readonly LaterEvent[] = [
  {
    id: "mouse",
    ...{ weight: 1, fromDay: 2 },
    // While guests are up, to see it
    comes: { from: 9 * 60, to: 18 * 60 },
    dry: true,
    // A cat of the inn keeps it out: see cat.ts.
    start: (world, state, config) =>
      hasUpgrade(state, "cat") ? state : bringMouse(world, state, config),
  },
  {
    id: "geyser",
    ...{ weight: 1, fromDay: 2 },
    // So that it is over by 8 PM, before anybody goes to bed
    comes: { from: 9 * 60, to: 16 * 60 },
    dry: true,
    start: startGeyser,
  },
]
