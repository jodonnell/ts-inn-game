import { describe, expect, it } from "vitest"
import {
  ASKS_DOWN,
  ASKS_FOR_LUGGAGE,
  THANKS_FOR_DOWN,
  THANKS_FOR_LUGGAGE,
} from "@/src/sim/awaiting"
import { CLUES } from "@/src/sim/clues"
import { CONFIG } from "@/src/sim/config"
import { LOOKS_AT_THEM } from "@/src/sim/lookingOut"
import { SAID_AT_NAP } from "@/src/sim/naps"
import { CRIES } from "@/src/sim/uproar"
import { DIALOGUE } from "@/src/sim/dialogue"
import { GRUMBLES, GUM, NOBODY_MADE_ANY, OF_EXTRAS } from "@/src/sim/grumbling"
import { OUTBURSTS, stillThereAfter } from "@/src/sim/intruding"
import { NO_COFFEE, PRAISES } from "@/src/sim/coffee"
import { MESSAGES } from "@/src/sim/messages"
import { BUS_LINES } from "@/src/sim/bus"
import { MOUSE_SCREAMS } from "@/src/sim/mice"
import { MINDS } from "@/src/sim/minding"
import { FLOOD_SHOUTS } from "@/src/sim/pileUp"
import { SHOUTS } from "@/src/sim/outage"
import { SURPRISES } from "@/src/sim/surprise"
import { PARTY_LINES } from "@/src/sim/surpriseParty"
import { QUARREL } from "@/src/sim/quarrel"
import { DOOR_REMARKS, PORTRAIT_REMARKS, REMARKS } from "@/src/sim/passingBy"
import { SONG, WOKEN_BY_NOISE } from "@/src/sim/singing"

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
      ...["needsRoomToday", "turnedAwayToday", "assignedToday"],
      ...["reassignedToday", "isBetterToday", "settledInToday"],
      "turnedAwayFull",
      ...["needsRoomImpatient", "needsRoomAngry"],
      ...["callsOut", "callsOutAngry", "givesUp"],
      ...["getOut", "getOutAgain", "stillThere"],
      ...OUTBURSTS,
      ...shoutsWhileThere(),
      ...Object.values(BUS_LINES),
      ...MOUSE_SCREAMS,
      ...["getItOut", "mouseComes", "sawMouse", "mouseOut", "mouseOutAtOnce"],
      "gooseBitMe",
      ...["asksForTowel", "getsTowel", "getsTowelLate"],
      ...["saysToiletBlocked", "toiletWorks", "toiletWorksLate"],
      ...["asksForCoffee", "getsCoffee", "getsCoffeeLate"],
      ...["asksForSheets", "getsSheets", "getsSheetsLate"],
      ...["saysCobweb", "getsCobwebSwept", "getsCobwebSweptLate"],
      ...["saysBinIsFull", "getsBinEmptied", "getsBinEmptiedLate"],
      ...["findsRoomMadeUp", "findsRoomNotMadeUp"],
      ...[...MINDS, "notMyLuggage"],
      ...[...ASKS_FOR_LUGGAGE, ...ASKS_DOWN, THANKS_FOR_DOWN],
      ...Object.values(THANKS_FOR_LUGGAGE),
      "buysSnack",
      ...SHOUTS,
      ...FLOOD_SHOUTS,
      ...SURPRISES,
      ...PARTY_LINES,
      ...[...NO_COFFEE, ...PRAISES],
      ...["checksOut", "checksOutAgain", "leavesKey"],
      // In place of a plain goodbye
      ...["goodbyeHappy", "goodbyeUnhappy"],
      // Of who comes home from a party, and of whom they wake
      ...[...SONG.loudly, ...SONG.softly, "saysSorry"],
      ...WOKEN_BY_NOISE,
      // Said in passing
      ...[...Object.values(REMARKS), ...Object.values(CLUES)].flat(),
      ...DOOR_REMARKS,
      ...PORTRAIT_REMARKS,
      // By Sally, the maid
      ...[...Object.values(GRUMBLES).flat(), "whatDidIMiss"],
      ...Object.values(OF_EXTRAS).flatMap(({ given, taken }) => [given, taken]),
      ...NOBODY_MADE_ANY,
      ...GUM,
      // By who has reserved a room: see stepEnding.test.ts
      ...["hasReservation", "helpsHimself", "wontMind", "getsTheKids"],
      "sleptWell",
      // By those who are there for a wedding: see wedding.test.ts
      ...["weddingAsks", "weddingSeat", "weddingMud", "weddingFire"],
      ...["weddingCoffee", "weddingBegins", "weddingRing"],
      ...["weddingWed", "weddingNotReady", "weddingRuined"],
      // At the children: see uproar.test.ts
      ...[...CRIES, ...LOOKS_AT_THEM, ...SAID_AT_NAP],
      ...QUARREL,
      // Between two who aren't speaking: see notSpeaking.test.ts
      ...MESSAGES.flatMap(({ says, asks }) => [says, asks]),
      ...["wontSpeakFirst", "wantsMessenger", "wantsToHear"],
      ...["makesUp", "makesUpToo", "hadEnough", "hadEnoughToo"],
    ]
    const answers = Object.values(DIALOGUE).flatMap(({ choices }) =>
      choices.map(({ next }) => next),
    )
    // They say that they will wait for a key whichever room it is of.
    expect(new Set([...starts, ...answers])).toEqual(
      new Set(Object.keys(DIALOGUE)),
    )
  })

  it("has each message be told word for word by one answer alone", () => {
    for (const { asks, right, wrong } of MESSAGES) {
      const closer = DIALOGUE[asks].choices.filter(
        ({ next }) => DIALOGUE[next].outcome === "comesCloser",
      )
      expect(closer.map(({ id }) => id)).toEqual([right])
      expect(DIALOGUE[asks].choices.map(({ id }) => id).sort()).toEqual(
        [right, ...wrong].sort(),
      )
    }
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
