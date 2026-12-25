import { startClocks } from "./clocksBack"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { startSeance } from "./seance"
import { beginSmoke } from "./smoke"
import { bringSnow } from "./snowballs"
import { allLeaveThen, allStayIdle, allStayThen } from "./stayingLonger"
import { startStormIn } from "./stormIn"
import { startTrain } from "./train"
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
    id: "train",
    ...{ weight: 1, fromDay: 2 },
    // As the day begins, before anybody gets up to check out
    comes: { from: 4 * 60 + 1, to: 4 * 60 + 2 },
    start: startTrain,
    // From shortly before bedtime, for the report that warns of it
    tryOut: { before: 8 * 60 + 11, prepare: allLeaveThen },
  },
  {
    id: "clocks",
    ...{ weight: 1, fromDay: 2 },
    // As the day begins, while all sleep
    comes: { from: 4 * 60 + 1, to: 4 * 60 + 2 },
    // Both have to do with when guests come down to check out.
    notWith: ["train"],
    start: startClocks,
    // From when players get up, at 6 AM
    tryOut: { before: -119 },
  },
  {
    id: "smoke",
    ...{ weight: 1, fromDay: 2 },
    // While many are still in bed, for them to stand in the street in their pajamas
    comes: { from: 7 * 60, to: 8 * 60 + 30 },
    // Nobody could be in line for that from out there.
    notWith: ["train"],
    start: beginSmoke,
  },
  {
    id: "seance",
    ...{ weight: 1, fromDay: 2 },
    comes: { from: 18 * 60 + 30, to: 19 * 60 + 15 },
    // The power that fails in it is back after a while, as no rain is to end first.
    dry: true,
    start: startSeance,
    tryOut: { prepare: allStayThen },
  },
  {
    id: "snowball-fight",
    ...{ weight: 1, fromDay: 2 },
    // By daylight
    comes: { from: 10 * 60, to: 17 * 60 },
    dry: true,
    start: bringSnow,
    // With the players at the desk, where it happens
    tryOut: {
      prepare: ({ desk }, state) => ({
        ...state,
        players: state.players.map((each) => ({ ...each, place: desk })),
      }),
    },
  },
  {
    id: "storm-in",
    ...{ weight: 1, fromDay: 2 },
    // As players are up and most guests aren't
    comes: { from: 6 * 60 + 30, to: 7 * 60 + 30 },
    // It brings its own storm,
    dry: true,
    // and all of these have to do with who is in the lobby, or with its front door.
    notWith: ["mouse", "smoke", "seance", "snowball-fight"],
    start: startStormIn,
    // From when it storms, for people to come in for shelter within two minutes
    tryOut: { before: -30, prepare: allStayIdle },
  },
]
