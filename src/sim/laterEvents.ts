import { sendChoir } from "./choir"
import { beginEnvy } from "./envy"
import { settleKevin } from "./alarms"
import { expectNamed } from "./arrivals"
import { awaitHiccups } from "./hiccups"
import { stickBell } from "./stuckBell"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { settleEdgar } from "./porter"
import { allStayIn } from "./tryOut"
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
    id: "coffee-envy",
    ...{ weight: 1, fromDay: 2 },
    // Most are out before that.
    comes: { from: 14 * 60, to: 17 * 60 },
    // Without power there is no coffee.
    dry: true,
    start: beginEnvy,
    tryOut: { prepare: allStayIn },
  },
  {
    id: "edgar",
    ...{ weight: 1, fromDay: 2 },
    // Before anybody comes in: the first who does is him.
    comes: { from: 9 * 60, to: 10 * 60 },
    dry: true,
    start: (_, state) => expectNamed(state, "edgar"),
    tryOut: { prepare: settleEdgar },
  },
  {
    id: "hiccups",
    ...{ weight: 1, fromDay: 2 },
    // The first are asleep by then, and others up for hours.
    comes: { from: 21 * 60 + 15, to: 22 * 60 },
    dry: true,
    start: awaitHiccups,
    tryOut: { prepare: allStayIn },
  },
  {
    id: "alarms",
    ...{ weight: 1, fromDay: 2 },
    // Before anybody comes in: the first who does is Kevin Strand.
    comes: { from: 9 * 60, to: 10 * 60 },
    dry: true,
    start: (_, state) => expectNamed(state, "kevin"),
    // Half an hour or so before the first clock, which is in the evening
    tryOut: { before: -7 * 60, prepare: settleKevin },
  },
  {
    id: "stuck-bell",
    ...{ weight: 1, fromDay: 2 },
    // While guests are up and in, and new ones come to the desk
    comes: { from: 10 * 60, to: 17 * 60 },
    dry: true,
    start: (_, state) => stickBell(state),
    tryOut: { prepare: allStayIn },
  },
  {
    id: "choir",
    ...{ weight: 1, fromDay: 2 },
    // Once players are up at 6 AM, and while most guests still sleep
    comes: { from: 6 * 60 + 15, to: 6 * 60 + 50 },
    dry: true,
    start: sendChoir,
  },
]
