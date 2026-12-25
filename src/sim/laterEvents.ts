import { startNap } from "./naps"
import { startFeud } from "./notSpeaking"
import { stopBus } from "./bus"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { awaitParty } from "./surpriseParty"
import { withAllIn, withLongerStays } from "./triedOut"
import { hasUpgrade } from "./upgrades"
import { askForWedding } from "./wedding"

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
    // Two guests who aren't: see notSpeaking.ts.
    id: "not-speaking",
    ...{ weight: 1, fromDay: 2 },
    comes: { from: 10 * 60, to: 13 * 60 },
    start: startFeud,
    tryOut: { prepare: (_, state) => withLongerStays(state), keep: withAllIn },
  },
  {
    // Everybody on it needs a toilet: see bus.ts.
    id: "tour-bus",
    ...{ weight: 1, fromDay: 2 },
    // While most guests are out, and long before bedtime
    comes: { from: 11 * 60, to: 14 * 60 },
    start: stopBus,
  },
  {
    // Twelve who lie down in the lobby, and pay for silence: see naps.ts.
    id: "nap-convention",
    ...{ weight: 1, fromDay: 2 },
    // As others ring the phone and come in from the street
    comes: { from: 13 * 60, to: 16 * 60 },
    // Each of them fills the lobby.
    notWith: ["tour-bus"],
    start: startNap,
  },
  {
    // Friends who come in for a guest: see surpriseParty.ts.
    id: "surprise-party",
    ...{ weight: 1, fromDay: 2 },
    comes: { from: 14 * 60, to: 16 * 60 },
    // The first two fill the lobby. And who has fallen out may be the guest to be surprised.
    notWith: ["tour-bus", "nap-convention", "not-speaking"],
    start: awaitParty,
    tryOut: { prepare: (_, state) => withLongerStays(state), keep: withAllIn },
  },
  {
    // Somebody asks in the morning to hold theirs in the lobby: see wedding.ts.
    id: "wedding",
    ...{ weight: 1, fromDay: 2 },
    comes: { from: 9 * 60, to: 10 * 60 + 30 },
    // It takes a clean floor and coffee: no mud from the rain, and no power failure.
    dry: true,
    // All of them fill the lobby, or take the seats that its guests are to have.
    notWith: ["tour-bus", "nap-convention", "surprise-party", "not-speaking"],
    start: askForWedding,
  },
]
