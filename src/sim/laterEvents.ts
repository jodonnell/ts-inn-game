import { releaseBees } from "./bees"
import { CONFIG } from "./config"
import { awaitGoose } from "./gooseReturns"
import { sendHen } from "./hen"
import { awaitPercy, settlePercy } from "./percy"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { bringRaccoon } from "./raccoon"
import { nestInRubbish, RUBBISH_MOUSE, withRubbishAbout } from "./rubbishMouse"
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
      hasUpgrade(state, "cat") ? state : bringMouse(world, state, config, true),
  },
  {
    id: "goose-returns",
    ...{ weight: 1, fromDay: 1 },
    // 9 AM to 2 PM, so that there are hours left to forget the front door in
    comes: { from: 9 * 60, to: 14 * 60 },
    dry: true,
    start: awaitGoose,
    // It remembers the first of the players.
    tryOut: {
      prepare: (_, state) => ({
        ...state,
        grudge: { kind: "player", id: state.players[0].id },
      }),
    },
  },
  {
    id: "hen",
    ...{ weight: 1, fromDay: 1 },
    // For her to be worth keeping until the evening
    comes: { from: 9 * 60, to: 13 * 60 },
    dry: true,
    start: sendHen,
  },
  {
    id: "bees",
    ...{ weight: 1, fromDay: 1 },
    // While guests are up in their rooms, and hours before the bees leave by themselves
    comes: { from: 9 * 60, to: 15 * 60 },
    dry: true,
    start: releaseBees,
  },
  {
    id: "raccoon",
    ...{ weight: 1, fromDay: 1 },
    // Hours before it would leave by itself
    comes: { from: 9 * 60, to: 15 * 60 },
    dry: true,
    start: bringRaccoon,
  },
  {
    id: RUBBISH_MOUSE,
    ...{ weight: 1, fromDay: 1 },
    // In the night after the day, once everybody sleeps
    comes: CONFIG.troubles.rubbishMouse.comes,
    start: nestInRubbish,
    // From before the evening, in which a guest hears something in their rubbish
    tryOut: { before: 8 * 60 + 45, prepare: withRubbishAbout },
  },
  {
    id: "trevor",
    // Before anybody comes in on that day, which is too early for Saturday
    ...{ weight: 1, fromDay: 2 },
    comes: { from: 8 * 60 + 30, to: 9 * 60 + 30 },
    dry: true,
    start: awaitPercy,
    // He is in his room already, and his mouse gets out from 9 AM on.
    tryOut: { before: 35, prepare: settlePercy },
  },
]
