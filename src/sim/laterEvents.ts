import { sendInspector } from "./inspector"
import { withSomebodyLeaving } from "./leavingToday"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { bringPlumber, withPlumberReal } from "./plumber"
import { sendReviewer } from "./reviewer"
import { hasUpgrade } from "./upgrades"
import { sendValuer } from "./valuer"
import { callTaxi } from "./vanished"
import { startWontLeave } from "./wontLeave"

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
    id: "wont-leave",
    ...{ weight: 1, fromDay: 2 },
    // Before the first of those who check out goes down
    comes: { from: 7 * 60, to: 8 * 60 },
    start: (_, state) => startWontLeave(state),
    tryOut: { before: 10, prepare: withSomebodyLeaving(5) },
  },
  {
    id: "reviewer",
    ...{ weight: 1, fromDay: 2 },
    // Before anybody new comes in, the first of whom it is
    comes: { from: 8 * 60, to: 10 * 60 },
    start: (_, state) => sendReviewer(state),
  },
  {
    id: "vanished",
    ...{ weight: 1, fromDay: 2 },
    // Before most go down to check out
    comes: { from: 7 * 60 + 30, to: 8 * 60 + 30 },
    // Both are about the first who is to check out.
    notWith: ["wont-leave"],
    start: (_, state, config) => callTaxi(state, config),
    // They go only after they could have vanished.
    tryOut: { before: 20, prepare: withSomebodyLeaving(90) },
  },
  {
    // He is a fake or a real one by chance.
    id: "fake-plumber",
    ...{ weight: 1, fromDay: 2 },
    // While most guests are out, and there is a day left to put it right
    comes: { from: 10 * 60, to: 15 * 60 },
    start: bringPlumber,
    // Just after he has come in, for it to be known which one he is
    tryOut: {
      before: -1,
      ways: {
        "fake-plumber": withPlumberReal(false),
        "real-plumber": withPlumberReal(true),
      },
    },
  },
  {
    // The good things of the inn are set out from the morning of that day on: see goods.ts.
    id: "valuer",
    ...{ weight: 1, fromDay: 2 },
    // Once players have been up for a while, and well before the evening
    comes: { from: 10 * 60, to: 15 * 60 },
    // Only one who walks about the inn from outside at a time
    notWith: ["fake-plumber"],
    start: sendValuer,
    // 37 seconds, to find the good things and to hide them
    tryOut: { before: 60 },
  },
  {
    id: "inspector",
    ...{ weight: 1, fromDay: 2 },
    // Players have had the morning to clean, and it is over well before the evening
    comes: { from: 10 * 60, to: 14 * 60 },
    // Only one who walks about the inn from outside at a time
    notWith: ["fake-plumber", "valuer"],
    start: sendInspector,
  },
]
