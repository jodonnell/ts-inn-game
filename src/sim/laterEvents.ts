import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { cutPower } from "./power"
import { startRain } from "./weather"

/*
 * All that a later day may bring. To add an event, add one entry here, and nothing
 * elsewhere needs to know of it: see pickEvents.ts for what each field says, and how it is
 * picked. What the event does then has a file of its own, and its other numbers are in
 * config/.
 */
export const LATER_EVENTS: readonly LaterEvent[] = [
  {
    id: "rain",
    ...{ weight: 1, fromDay: 2 },
    // Most who come in do so from 10:30 AM to 6:30 PM.
    comes: { from: 10 * 60, to: 14 * 60 },
    start: startRain,
  },
  {
    id: "power",
    ...{ weight: 1, fromDay: 2 },
    // Once it rains as hard as it will, and an hour at least before that is over
    comes: { in: "rain", after: { from: 60, to: 180 } },
    start: (_, state) => cutPower(state),
  },
  {
    id: "mouse",
    ...{ weight: 1, fromDay: 2 },
    // While guests are up, to see it
    comes: { from: 9 * 60, to: 18 * 60 },
    notWith: ["rain"],
    start: bringMouse,
  },
]
