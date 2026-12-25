import { bringClaimants } from "./doubleBooked"
import { allStay, lockSomebodyIn } from "./lockedIn"
import { dropNumbers } from "./numbers"
import { readyForOstranders } from "./ostranderDay"
import { expectOstranders } from "./ostranders"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { readyToReserve, reserveRoom } from "./reservation"
import { hasUpgrade } from "./upgrades"
import { hurryNext, oneLeaves } from "./wrongHook"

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
    id: "reservation",
    ...{ weight: 1, fromDay: 2 },
    // Shortly before players get up, so that nobody has been promised the room
    comes: { from: 5 * 60 + 35, to: 5 * 60 + 55 },
    start: reserveRoom,
    // An hour before somebody offers more
    tryOut: { before: -(7 * 60 + 15), prepare: readyToReserve },
  },
  {
    id: "double-booked",
    ...{ weight: 1, fromDay: 2 },
    // Most who check out have by then, and most who are new come later.
    comes: { from: 10 * 60, to: 13 * 60 },
    // Both keep a room from all others.
    notWith: ["reservation"],
    start: (_, state, config) => bringClaimants(state, config),
  },
  {
    id: "ostranders",
    ...{ weight: 1, fromDay: 2 },
    // Before players get up. The two come in as others do, from 10:30 AM on.
    comes: { from: 5 * 60 + 35, to: 5 * 60 + 55 },
    // Who wants which room is enough to think of.
    notWith: ["reservation", "double-booked"],
    start: expectOstranders,
    // Shortly before he comes
    tryOut: { before: -(4 * 60 + 40), prepare: readyForOstranders },
  },
  {
    id: "wrong-hook",
    ...{ weight: 1, fromDay: 2 },
    // Before anybody checks out: the next who does is in a hurry.
    comes: { from: 5 * 60 + 35, to: 5 * 60 + 55 },
    // It is about who gets which key, as those are.
    notWith: ["reservation", "double-booked", "ostranders"],
    start: (_, state) => hurryNext(state),
    // Shortly before the first of them is up
    tryOut: { before: -15, prepare: oneLeaves },
  },
  {
    id: "locked-in",
    ...{ weight: 1, fromDay: 2 },
    // While somebody is up in their room, or soon after. They are out by 9 PM.
    comes: { from: 9 * 60, to: 15 * 60 },
    start: (_, state, config) => lockSomebodyIn(state, config),
    tryOut: { prepare: allStay },
  },
  {
    id: "room-numbers",
    ...{ weight: 1, fromDay: 2 },
    // Before most who are out come back, and new guests go up
    comes: { from: 10 * 60, to: 14 * 60 },
    // Guests go to a wrong room on those days for reasons of their own.
    notWith: ["reservation", "double-booked", "ostranders", "wrong-hook"],
    start: dropNumbers,
  },
]
