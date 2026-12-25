import { EARLY_GUEST } from "./arrivals"
import { awaitBat } from "./bat"
import { chilled, COLD } from "./cold"
import { awaitDog, readyForDog } from "./dog"
import { bringEarly, lastDayOfAll } from "./earlyGuest"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { sendSkunk } from "./skunk"
import { awaitTwoToGo, withEveryRoomTaken } from "./twoSingers"
import { bringClaimants } from "./doubleBooked"
import { allStay, lockSomebodyIn } from "./lockedIn"
import { dropNumbers } from "./numbers"
import { readyForOstranders } from "./ostranderDay"
import { expectOstranders } from "./ostranders"
import { readyToReserve, reserveRoom } from "./reservation"
import { hasUpgrade } from "./upgrades"
import { hurryNext, oneLeaves } from "./wrongHook"
import { startNap } from "./naps"
import { startFeud } from "./notSpeaking"
import { stopBus } from "./bus"
import { awaitParty } from "./surpriseParty"
import { withAllIn, withLongerStays } from "./triedOut"
import { askForWedding } from "./wedding"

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
    // They come home, and sing, only on the morning after.
    id: "two-singers",
    ...{ weight: 1, fromDay: 1 },
    // Before anybody goes to bed
    comes: { from: 19 * 60, to: 20 * 60 },
    dry: true,
    start: awaitTwoToGo,
    tryOut: { prepare: withEveryRoomTaken },
  },
  {
    id: EARLY_GUEST,
    // On Saturday, which is day 1, nothing comes before noon.
    ...{ weight: 1, fromDay: 2 },
    // Always at 7:30 AM, hours before anybody has checked out
    comes: { from: 7 * 60 + 30, to: 7 * 60 + 31 },
    dry: true,
    start: bringEarly,
    tryOut: { prepare: lastDayOfAll },
  },
  {
    id: COLD,
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 15 * 60, to: 16 * 60 },
    // It snows all the while.
    dry: true,
    // By a good fire nobody is in their room, to go out from or to flee.
    notWith: ["two-singers", "bat"],
    start: chilled,
  },
  {
    // It comes once somebody is in their room.
    id: "bat",
    ...{ weight: 1, fromDay: 1 },
    // As it gets dark, with a while to go until players can go to bed at 8 PM
    comes: { from: 18 * 60 + 30, to: 19 * 60 + 30 },
    dry: true,
    start: awaitBat,
  },
  {
    // He comes with the next new guest, for as many nights as they stay.
    id: "dog",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 9 * 60, to: 13 * 60 },
    start: awaitDog,
    tryOut: { before: 5, prepare: readyForDog },
  },
  {
    id: "skunk",
    ...{ weight: 1, fromDay: 1 },
    // While people come and go by the front door, and hours before it has had enough
    comes: { from: 8 * 60, to: 15 * 60 },
    dry: true,
    // One animal at that door is plenty.
    notWith: ["dog"],
    start: sendSkunk,
  },
  {
    id: "reservation",
    // Nothing comes before noon on Saturday, which is day 1.
    ...{ weight: 1, fromDay: 2 },
    // Shortly before players get up, so that nobody has been promised the room
    comes: { from: 5 * 60 + 35, to: 5 * 60 + 55 },
    start: reserveRoom,
    // An hour before somebody offers more
    tryOut: { before: -(7 * 60 + 15), prepare: readyToReserve },
  },
  {
    id: "double-booked",
    ...{ weight: 1, fromDay: 1 },
    // Most who check out have by then, and most who are new come later.
    comes: { from: 10 * 60, to: 13 * 60 },
    // Both keep a room from all others.
    notWith: ["reservation"],
    start: (_, state, config) => bringClaimants(state, config),
  },
  {
    id: "ostranders",
    // Nothing comes before noon on Saturday, which is day 1.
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
    // Nothing comes before noon on Saturday, which is day 1.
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
    ...{ weight: 1, fromDay: 1 },
    // While somebody is up in their room, or soon after. They are out by 9 PM.
    comes: { from: 9 * 60, to: 15 * 60 },
    start: (_, state, config) => lockSomebodyIn(state, config),
    tryOut: { prepare: allStay },
  },
  {
    id: "room-numbers",
    ...{ weight: 1, fromDay: 1 },
    // Before most who are out come back, and new guests go up
    comes: { from: 10 * 60, to: 14 * 60 },
    // Guests go to a wrong room on those days for reasons of their own.
    notWith: ["reservation", "double-booked", "ostranders", "wrong-hook"],
    start: dropNumbers,
  },
  {
    // Two guests who aren't: see notSpeaking.ts.
    id: "not-speaking",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 10 * 60, to: 13 * 60 },
    start: startFeud,
    tryOut: { prepare: (_, state) => withLongerStays(state), keep: withAllIn },
  },
  {
    // Everybody on it needs a toilet: see bus.ts.
    id: "tour-bus",
    ...{ weight: 1, fromDay: 1 },
    // While most guests are out, and long before bedtime
    comes: { from: 11 * 60, to: 14 * 60 },
    start: stopBus,
  },
  {
    // Twelve who lie down in the lobby, and pay for silence: see naps.ts.
    id: "nap-convention",
    ...{ weight: 1, fromDay: 1 },
    // As others ring the phone and come in from the street
    comes: { from: 13 * 60, to: 16 * 60 },
    // Each of them fills the lobby.
    notWith: ["tour-bus"],
    start: startNap,
  },
  {
    // Friends who come in for a guest: see surpriseParty.ts.
    id: "surprise-party",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 14 * 60, to: 16 * 60 },
    // The first two fill the lobby. And who has fallen out may be the guest to be surprised.
    notWith: ["tour-bus", "nap-convention", "not-speaking"],
    start: awaitParty,
    tryOut: { prepare: (_, state) => withLongerStays(state), keep: withAllIn },
  },
  {
    // Somebody asks in the morning to hold theirs in the lobby: see wedding.ts.
    id: "wedding",
    // It is paid for in the morning, and nothing comes before noon on Saturday, which is day 1.
    ...{ weight: 1, fromDay: 2 },
    comes: { from: 9 * 60, to: 10 * 60 + 30 },
    // It takes a clean floor and coffee: no mud from the rain, and no power failure.
    dry: true,
    // All of them fill the lobby, or take the seats that its guests are to have.
    notWith: ["tour-bus", "nap-convention", "surprise-party", "not-speaking"],
    start: askForWedding,
  },
]
