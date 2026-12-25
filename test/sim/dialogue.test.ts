import { ABOUT_SHOWER } from "@/src/sim/hotWater"
import { describe, expect, it } from "vitest"
import {
  ASKS_DOWN,
  ASKS_FOR_LUGGAGE,
  THANKS_FOR_DOWN,
  THANKS_FOR_LUGGAGE,
} from "@/src/sim/awaiting"
import { CLUES } from "@/src/sim/clues"
import { CLAIMS, WHEN_TOLD } from "@/src/sim/clocksBack"
import { BED_SHOUTS } from "@/src/sim/brokenBed"
import { ASKS_TO_BOOK, COMES_FOR_ROOM } from "@/src/sim/booked"
import { CONFIG } from "@/src/sim/config"
import { OF_STORM } from "@/src/sim/fedUp"
import { LOOKS_AT_THEM } from "@/src/sim/lookingOut"
import { CRIES } from "@/src/sim/uproar"
import { DIALOGUE } from "@/src/sim/dialogue"
import { IN_FOAM } from "@/src/sim/foamMinded"
import { QUARREL_LINES } from "@/src/sim/feud"
import {
  GLOATS,
  GRUMBLES,
  GUM,
  NOBODY_MADE_ANY,
  OF_EXTRAS,
} from "@/src/sim/grumbling"
import { OUTBURSTS, stillThereAfter } from "@/src/sim/intruding"
import { NO_COFFEE, PRAISES } from "@/src/sim/coffee"
import { MOUSE_SCREAMS } from "@/src/sim/mice"
import { MINDS } from "@/src/sim/minding"
import { FLOOD_SHOUTS } from "@/src/sim/pileUp"
import { SHOUTS } from "@/src/sim/outage"
import { IN_STREET, LEAVING } from "@/src/sim/smokedOut"
import { SEANCE_LINES } from "@/src/sim/seance"
import { SURPRISES } from "@/src/sim/surprise"
import { QUARREL } from "@/src/sim/quarrel"
import {
  DOOR_REMARKS,
  EXCUSES,
  PORTRAIT_REMARKS,
  REMARKS,
} from "@/src/sim/passingBy"
import { OF_KEEPSAKES } from "@/src/sim/priscilla"
import { SONG, WOKEN_BY_NOISE } from "@/src/sim/singing"
import { RING_LINES } from "@/src/sim/stepRing"
import { MUMBLES } from "@/src/sim/sleepwalking"

/** All that is shouted at somebody who stays, one after another. */
const shoutsWhileThere = () => {
  const lines = [stillThereAfter(undefined)]
  while (stillThereAfter(lines.at(-1)) !== lines[0])
    lines.push(stillThereAfter(lines.at(-1)))
  return lines
}

describe("the dialogue", () => {
  it("has no line that nobody can say, or choice to one that isn't there", () => {
    const starts = [
      ...["needsRoom", "assigned", "reassigned", "complaint", "isBetter"],
      ...["settledIn", "needsRoomAgain", "complaintAgain"],
      ...["waitsForKey", "asksForPromised", "asksIfReady"],
      // In place of those, by who comes in by day
      "needsRoomByDay",
      "comesToDie",
      ...["needsRoomToday", "turnedAwayToday", "assignedToday"],
      ...["reassignedToday", "isBetterToday", "settledInToday"],
      "turnedAwayFull",
      ...["needsRoomImpatient", "needsRoomAngry"],
      ...["callsOut", "callsOutAngry", "givesUp"],
      ...["getOut", "getOutAgain", "stillThere"],
      ...OUTBURSTS,
      ...MUMBLES,
      ...["wokeInHallway", "whoIsInMyBed"],
      ...shoutsWhileThere(),
      ...MOUSE_SCREAMS,
      ...RING_LINES,
      ...["getItOut", "mouseComes", "sawMouse", "mouseOut", "mouseOutAtOnce"],
      ...IN_FOAM,
      ...["gooseBitMe", "rainsOnMyBed", "snowballHitMe"],
      // While the hot water is short: see hotWater.test.ts
      ...["asksToShower", ...ABOUT_SHOWER],
      ...["washerWakes", "washerKnocks", "washerPasses"],
      ...["toddlerRanOff", "toddlerIsBack", "toddlerWoreOut"],
      ...[...BED_SHOUTS, "bedIsHere", "bedIsHereLate", "takesYourBed"],
      "whatIsThatNoise",
      ...["asksForTowel", "getsTowel", "getsTowelLate"],
      ...["saysToiletBlocked", "toiletWorks", "toiletWorksLate"],
      ...["asksForCoffee", "getsCoffee", "getsCoffeeLate"],
      ...["asksForSheets", "getsSheets", "getsSheetsLate"],
      ...["saysCobweb", "getsCobwebSwept", "getsCobwebSweptLate"],
      ...["saysBinIsFull", "getsBinEmptied", "getsBinEmptiedLate"],
      ...["leftShoe", "cameForShoe", "waitsForShoe"],
      ...["getsShoe", "leavesWithoutShoe", "forgivesForShoe"],
      // By who phones from outside: see bookings.test.ts
      ...Object.values(ASKS_TO_BOOK),
      ...[...Object.values(COMES_FOR_ROOM), "turnedAwayBooked"],
      ...["lovesBreakfast", "breakfastIsBurnt", "breakfastIsLate"],
      ...["breakfastIsCold", "givesUpOnBreakfast"],
      ...["findsRoomMadeUp", "findsRoomNotMadeUp"],
      ...[...MINDS, "notMyLuggage"],
      ...OF_KEEPSAKES,
      ...[...ASKS_FOR_LUGGAGE, ...ASKS_DOWN, THANKS_FOR_DOWN],
      ...Object.values(THANKS_FOR_LUGGAGE),
      "buysSnack",
      ...SHOUTS,
      ...FLOOD_SHOUTS,
      ...["toiletErupts", "toiletGurgles", "slippersSwim"],
      ...SURPRISES,
      ...[...LEAVING, ...IN_STREET],
      ...SEANCE_LINES,
      ...[...NO_COFFEE, ...PRAISES],
      ...["checksOut", "checksOutAgain", "leavesKey"],
      // Of who has a train to catch: see train.test.ts
      ...["callsTrain", "needsTrain", "offToTrain", "runsToTrain"],
      // In place of a plain goodbye
      ...["goodbyeHappy", "goodbyeUnhappy"],
      // Of who comes home from a party, and of whom they wake
      ...[...SONG.loudly, ...SONG.softly, "saysSorry"],
      ...WOKEN_BY_NOISE,
      // By who is an hour early
      ...[...CLAIMS, ...WHEN_TOLD, "foundOutTheTime"],
      // Said in passing
      ...[...Object.values(REMARKS), ...Object.values(CLUES)].flat(),
      ...[...DOOR_REMARKS, ...PORTRAIT_REMARKS, ...EXCUSES],
      // By Sally, the maid
      ...[...Object.values(GRUMBLES).flat(), "whatDidIMiss"],
      ...Object.values(OF_EXTRAS).flatMap(({ given, taken }) => [given, taken]),
      ...[...NOBODY_MADE_ANY, ...GUM, ...GLOATS, ...QUARREL_LINES],
      // By who has reserved a room: see stepEnding.test.ts
      ...["hasReservation", "helpsHimself", "wontMind", "getsTheKids"],
      "sleptWell",
      // At the children: see uproar.test.ts
      ...[...CRIES, ...LOOKS_AT_THEM],
      ...QUARREL,
      ...OF_STORM,
      // By a guest who is stopped: see confronting.test.ts
      ...["whatIsIt", "isCaught", "goodbyeWithLoot"],
    ]
    const answers = Object.values(DIALOGUE).flatMap(({ choices }) =>
      choices.map(({ next }) => next),
    )
    // They say that they will wait for a key whichever room it is of.
    expect(new Set([...starts, ...answers])).toEqual(
      new Set(Object.keys(DIALOGUE)),
    )
  })

  it("tells the choices of a line apart", () => {
    for (const { choices } of Object.values(DIALOGUE)) {
      expect(new Set(choices.map(({ id }) => id)).size).toBe(choices.length)
    }
  })

  it("has a guest who may choose take the master bedroom, the dearest", () => {
    const prices = Object.entries(CONFIG.roomPrices)
    const [[dearest]] = prices.toSorted(([, one], [, other]) => other - one)
    expect(DIALOGUE.choosesMaster.chooses).toBe(dearest)
  })
})
