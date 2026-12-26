import { settleKevin } from "./alarms"
import { expectNamed } from "./arrivals"
import { releaseBees } from "./bees"
import { sendChoir } from "./choir"
import { CONFIG } from "./config"
import { beginEnvy } from "./envy"
import { awaitGoose } from "./gooseReturns"
import { sendHen } from "./hen"
import { awaitHiccups } from "./hiccups"
import { sendInspector } from "./inspector"
import { withSomebodyLeaving } from "./leavingToday"
import { awaitPercy, settlePercy } from "./percy"
import { EARLY_GUEST } from "./arrivals"
import { awaitBat } from "./bat"
import { chilled, COLD } from "./cold"
import { awaitDog, readyForDog } from "./dog"
import { bringEarly, lastDayOfAll } from "./earlyGuest"
import { startBrokenBed } from "./brokenBed"
import { headDown } from "./cheese"
import { startClocks } from "./clocksBack"
import { startFoam } from "./foam"
import { startGeyser } from "./geyser"
import { startHotWater } from "./hotWater"
import { startLeaks } from "./leaks"
import type { LaterEvent } from "./pickEvents"
import { bringMouse } from "./pileUp"
import { bringPlumber, withPlumberReal } from "./plumber"
import { settleEdgar } from "./porter"
import { bringRaccoon } from "./raccoon"
import { sendReviewer } from "./reviewer"
import { nestInRubbish, RUBBISH_MOUSE, withRubbishAbout } from "./rubbishMouse"
import { stickBell } from "./stuckBell"
import { allStayIn } from "./tryOut"
import { sendSkunk } from "./skunk"
import { awaitTwoToGo, withEveryRoomTaken } from "./twoSingers"
import { bringClaimants } from "./doubleBooked"
import { allStay, lockSomebodyIn } from "./lockedIn"
import { dropNumbers } from "./numbers"
import { readyForOstranders } from "./ostranderDay"
import { expectOstranders } from "./ostranders"
import { readyToReserve, reserveRoom } from "./reservation"
import { stayTwoDays } from "./stayingOn"
import { startRing } from "./stepRing"
import { startSeance } from "./seance"
import { beginSmoke } from "./smoke"
import { bringSnow } from "./snowballs"
import { allLeaveThen, allStayIdle, allStayThen } from "./stayingLonger"
import { startStormIn } from "./stormIn"
import { startTrain } from "./train"
import { startPriscilla } from "./priscilla"
import { leaveBox } from "./mothersBox"
import { bringBob } from "./bob"
import { meetInLobby } from "./otherLobby"
import { missShoe } from "./shoe"
import { startSleepwalk } from "./sleepwalking"
import { startThief } from "./thief"
import { startToddler } from "./toddler"
import {
  afterFormerGuest,
  byTheCloset,
  stayOn,
  withKitchen,
  withPriscilla,
} from "./tryingOut"
import { hasUpgrade } from "./upgrades"
import { sendValuer } from "./valuer"
import { callTaxi } from "./vanished"
import { startWontLeave } from "./wontLeave"
import { hurryNext, oneLeaves } from "./wrongHook"
import { startNap } from "./naps"
import { startFeud } from "./notSpeaking"
import { stopBus } from "./bus"
import { awaitParty } from "./surpriseParty"
import { withAllIn, withLongerStays } from "./triedOut"
import { askForWedding } from "./wedding"
import { setWasherOff } from "./walkingWasher"

/*
 * All that a later day may bring. To add an event, add one entry here, and nothing
 * elsewhere needs to know of it: see pickEvents.ts for what each field says, and how it is
 * picked. What the event does then has a file of its own, and its other numbers are in
 * config/. Saves go by the place of an event in this list, so add new ones at its end, and
 * raise SAVE_VERSION if any other moves.
 *
 * Saturday, which is day 1, is to have only those that few guests are enough for and that
 * players can cope with so early. So the thief, the sleepwalker and the broken bed wait for
 * Sunday.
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
  {
    id: "coffee-envy",
    ...{ weight: 1, fromDay: 1 },
    // Most are out before that.
    comes: { from: 14 * 60, to: 17 * 60 },
    // Without power there is no coffee.
    dry: true,
    start: beginEnvy,
    tryOut: { prepare: allStayIn },
  },
  {
    id: "edgar",
    // He is the first who comes in on his day, and is awaited too early for Saturday.
    ...{ weight: 1, fromDay: 2 },
    // Before anybody comes in: the first who does is him.
    comes: { from: 9 * 60, to: 10 * 60 },
    dry: true,
    start: (_, state) => expectNamed(state, "edgar"),
    tryOut: { prepare: settleEdgar },
  },
  {
    id: "hiccups",
    ...{ weight: 1, fromDay: 1 },
    // The first are asleep by then, and others up for hours.
    comes: { from: 21 * 60 + 15, to: 22 * 60 },
    dry: true,
    start: awaitHiccups,
    tryOut: { prepare: allStayIn },
  },
  {
    id: "alarms",
    // As for Edgar: he is awaited too early for Saturday.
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
    ...{ weight: 1, fromDay: 1 },
    // While guests are up and in, and new ones come to the desk
    comes: { from: 10 * 60, to: 17 * 60 },
    dry: true,
    start: (_, state) => stickBell(state),
    tryOut: { prepare: allStayIn },
  },
  {
    id: "choir",
    // It comes too early for Saturday.
    ...{ weight: 1, fromDay: 2 },
    // Once players are up at 6 AM, and while most guests still sleep
    comes: { from: 6 * 60 + 15, to: 6 * 60 + 50 },
    dry: true,
    start: sendChoir,
  },
  {
    id: "wont-leave",
    // It comes too early for Saturday.
    ...{ weight: 1, fromDay: 2 },
    // Before the first of those who check out goes down
    comes: { from: 7 * 60, to: 8 * 60 },
    start: (_, state) => startWontLeave(state),
    tryOut: { before: 10, prepare: withSomebodyLeaving(5) },
  },
  {
    id: "reviewer",
    // It comes too early for Saturday.
    ...{ weight: 1, fromDay: 2 },
    // Before anybody new comes in, the first of whom it is
    comes: { from: 8 * 60, to: 10 * 60 },
    start: (_, state) => sendReviewer(state),
  },
  {
    id: "vanished",
    // It comes too early for Saturday.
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
    ...{ weight: 1, fromDay: 1 },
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
    ...{ weight: 1, fromDay: 1 },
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
    ...{ weight: 1, fromDay: 1 },
    // Players have had the morning to clean, and it is over well before the evening
    comes: { from: 10 * 60, to: 14 * 60 },
    // Only one who walks about the inn from outside at a time
    notWith: ["fake-plumber", "valuer"],
    start: sendInspector,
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
    // The plumber would be shut in with them, or out of where he works.
    notWith: ["fake-plumber"],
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
    tryOut: { prepare: stayTwoDays },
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
    tryOut: { prepare: stayTwoDays },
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
    // Nobody could be in line for that from out there, wait there for their room, or refuse to
    // leave it.
    notWith: ["train", "early-guest", "wont-leave"],
    start: beginSmoke,
  },
  {
    id: "seance",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 18 * 60 + 30, to: 19 * 60 + 15 },
    // The power that fails in it is back after a while, as no rain is to end first.
    dry: true,
    // Both of these have guests see to something upstairs at that hour, and there are few.
    notWith: ["hot-water", "priscilla"],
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
  {
    id: "sleepwalker",
    // Not on Saturday: whatever gets players up at night is too hard so early.
    ...{ weight: 1, fromDay: 2 },
    // 1:45 to 2:15 AM, so that it is over before the next day begins
    comes: { from: 25 * 60 + 45, to: 26 * 60 + 15 },
    // Both get players out of bed, and show them where to go.
    notWith: ["broken-bed"],
    start: startSleepwalk,
    tryOut: { before: 10, prepare: stayOn, inBed: true },
  },
  {
    id: "toddler",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 18 * 60, to: 19 * 60 + 30 },
    // Each has players run all over the inn in the same evening.
    notWith: ["priscilla"],
    start: startToddler,
    tryOut: { prepare: stayOn },
  },
  {
    id: "broken-bed",
    // Not on Saturday, as for the sleepwalker.
    ...{ weight: 1, fromDay: 2 },
    // Just before midnight, as who is up then with nobody to see to falls asleep
    comes: { from: 24 * 60 - 2, to: 24 * 60 - 1 },
    notWith: ["sleepwalker"],
    start: startBrokenBed,
    tryOut: { before: 10, prepare: stayOn },
  },
  {
    id: "thief",
    // Not on Saturday: there are too few guests then for one to hide among.
    ...{ weight: 1, fromDay: 2 },
    comes: { from: 9 * 60, to: 13 * 60 },
    start: startThief,
    tryOut: { prepare: byTheCloset },
  },
  {
    id: "shoe",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 10 * 60, to: 13 * 60 },
    start: missShoe,
    tryOut: { prepare: afterFormerGuest },
  },
  {
    id: "priscilla",
    ...{ weight: 1, fromDay: 1 },
    // Before players can go to bed
    comes: { from: 18 * 60 + 40, to: 19 * 60 + 20 },
    start: startPriscilla,
    tryOut: { prepare: withPriscilla },
  },
  {
    id: "box",
    ...{ weight: 1, fromDay: 1 },
    // While people check out, and with hours left for whose it is to come by
    comes: { from: 10 * 60, to: 13 * 60 },
    // Two who ring and come by for what they left would be the same thing twice.
    notWith: ["shoe"],
    start: leaveBox,
    tryOut: { prepare: withSomebodyLeaving(10) },
  },
  {
    id: "other-lobby",
    ...{ weight: 1, fromDay: 1 },
    comes: { from: 14 * 60, to: 16 * 60 },
    // Both have somebody who waits in the lobby and somebody who rings.
    notWith: ["shoe", "box"],
    start: meetInLobby,
  },
  {
    id: "bob",
    ...{ weight: 1, fromDay: 1 },
    // Once most are asleep, with time left before midnight to see to him
    comes: { from: 21 * 60 + 45, to: 22 * 60 + 10 },
    // Each has people woken in the same evening.
    notWith: ["hiccups", "broken-bed"],
    start: bringBob,
    tryOut: { prepare: stayOn },
  },
  {
    id: "night-cheese",
    ...{ weight: 1, fromDay: 1 },
    // Late enough for most to be in bed, and so that all of it is over before midnight
    comes: { from: 21 * 60 + 30, to: 22 * 60 + 15 },
    needs: "kitchen",
    // In each of these somebody else is up and about in the hallway that night.
    notWith: ["sleepwalker", "broken-bed", "priscilla", "bob", "hiccups"],
    start: headDown,
    tryOut: { prepare: withKitchen },
  },
]
