import { startClocks } from "./clocksBack"
import { startFoam } from "./foam"
import { startGeyser } from "./geyser"
import { startHotWater } from "./hotWater"
import { startLeaks } from "./leaks"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { stayOn } from "./stayingOn"
import { startRing } from "./stepRing"
import { startSeance } from "./seance"
import { beginSmoke } from "./smoke"
import { bringSnow } from "./snowballs"
import { allLeaveThen, allStayIdle, allStayThen } from "./stayingLonger"
import { startStormIn } from "./stormIn"
import { startTrain } from "./train"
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
  {
    id: "train",
    ...{ weight: 1, fromDay: 1 },
    // As the day begins, before anybody gets up to check out
    comes: { from: 4 * 60 + 1, to: 4 * 60 + 2 },
    start: startTrain,
    // From shortly before bedtime, for the report that warns of it
    tryOut: { before: 8 * 60 + 11, prepare: allLeaveThen },
  },
  {
    id: "clocks",
    ...{ weight: 1, fromDay: 1 },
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
    ...{ weight: 1, fromDay: 1 },
    // While many are still in bed, for them to stand in the street in their pajamas
    comes: { from: 7 * 60, to: 8 * 60 + 30 },
    // Nobody could be in line for that from out there.
    notWith: ["train"],
    start: beginSmoke,
  },
  {
    id: "seance",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 18 * 60 + 30, to: 19 * 60 + 15 },
    // The power that fails in it is back after a while, as no rain is to end first.
    dry: true,
    start: startSeance,
    tryOut: { prepare: allStayThen },
  },
  {
    id: "snowball-fight",
    ...{ weight: 1, fromDay: 1 },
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
    ...{ weight: 1, fromDay: 1 },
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
