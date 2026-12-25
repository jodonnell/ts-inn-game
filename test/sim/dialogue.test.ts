import { PORTERS_LINES } from "@/src/sim/porter"
import { BELL_SHOUTS } from "@/src/sim/stuckBellHeard"
import { describe, expect, it } from "vitest"
import {
  ASKS_DOWN,
  ASKS_FOR_LUGGAGE,
  THANKS_FOR_DOWN,
  THANKS_FOR_LUGGAGE,
} from "@/src/sim/awaiting"
import { PRAISES_OF_CLOCKS, WOKEN_BY_CLOCK } from "@/src/sim/alarmClocks"
import { CLUES } from "@/src/sim/clues"
import { ASKS_TO_BOOK, COMES_FOR_ROOM } from "@/src/sim/booked"
import { CHOIR_LINES } from "@/src/sim/choir"
import { CONFIG } from "@/src/sim/config"
import { ANSWERS } from "@/src/sim/plumberTalk"
import { LOOKS_AT_THEM } from "@/src/sim/lookingOut"
import { CRIES } from "@/src/sim/uproar"
import { DIALOGUE } from "@/src/sim/dialogue"
import { QUARREL_LINES } from "@/src/sim/feud"
import {
  GLOATS,
  GRUMBLES,
  GUM,
  NOBODY_MADE_ANY,
  OF_EXTRAS,
} from "@/src/sim/grumbling"
import { VALUER_LINES } from "@/src/sim/valuer"
import { NOTES, VERDICTS } from "@/src/sim/inspector"
import { OUTBURSTS, stillThereAfter } from "@/src/sim/intruding"
import { NO_COFFEE, PRAISES } from "@/src/sim/coffee"
import { HICS } from "@/src/sim/hiccups"
import { MOUSE_SCREAMS, RUBBISH_SCREAMS } from "@/src/sim/mice"
import { MINDS } from "@/src/sim/minding"
import { FLOOD_SHOUTS } from "@/src/sim/pileUp"
import { SHOUTS } from "@/src/sim/outage"
import { SURPRISES } from "@/src/sim/surprise"
import { QUARREL } from "@/src/sim/quarrel"
import { DOOR_REMARKS, PORTRAIT_REMARKS, REMARKS } from "@/src/sim/passingBy"
import { MUMBLES } from "@/src/sim/vanished"
import { SONG, WOKEN_BY_NOISE } from "@/src/sim/singing"
import { TREVOR_CRIES } from "@/src/sim/trevor"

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
      // And of Percy Vale, the magician
      ...["percyArrives", "percyGetsKey", "percySettlesIn", "percyLeaves"],
      ...["needsRoomImpatient", "needsRoomAngry"],
      ...["callsOut", "callsOutAngry", "givesUp"],
      ...["getOut", "getOutAgain", "stillThere"],
      ...OUTBURSTS,
      ...shoutsWhileThere(),
      ...[...MOUSE_SCREAMS, ...RUBBISH_SCREAMS, "binRustles"],
      ...["getItOut", "mouseComes", "sawMouse", "mouseOut", "mouseOutAtOnce"],
      "sawRaccoon",
      ...[...TREVOR_CRIES, "trevorFollows"],
      ...["trevorIsHome", "trevorWasChased", "trevorIsGone"],
      ...["gooseBitMe", "slippedOnEgg", "beesInMyRoom", "beesStungMe"],
      ...[...HICS, "sawYouCreep", "drinksWater", "scaredOutOfThem"],
      ...BELL_SHOUTS,
      ...[
        "asksForTowelAtDesk",
        "toiletBlockedAtDesk",
        "asksForCoffeeAtDesk",
        "binIsFullAtDesk",
        "cobwebAtDesk",
        "asksForSheetsAtDesk",
      ],
      "neverMind",
      ...["asksForTowel", "getsTowel", "getsTowelLate"],
      ...["saysToiletBlocked", "toiletWorks", "toiletWorksLate"],
      "enviesCoffee",
      ...["asksForCoffee", "getsCoffee", "getsCoffeeLate"],
      ...["asksForSheets", "getsSheets", "getsSheetsLate"],
      ...["saysCobweb", "getsCobwebSwept", "getsCobwebSweptLate"],
      ...["saysBinIsFull", "getsBinEmptied", "getsBinEmptiedLate"],
      // By who phones from outside: see bookings.test.ts
      ...Object.values(ASKS_TO_BOOK),
      ...[...Object.values(COMES_FOR_ROOM), "turnedAwayBooked"],
      ...["lovesBreakfast", "breakfastIsBurnt", "breakfastIsLate"],
      ...["breakfastIsCold", "givesUpOnBreakfast"],
      ...["findsRoomMadeUp", "findsRoomNotMadeUp"],
      ...[...MINDS, "notMyLuggage"],
      ...[...ASKS_FOR_LUGGAGE, ...ASKS_DOWN, THANKS_FOR_DOWN],
      ...Object.values(THANKS_FOR_LUGGAGE),
      "buysSnack",
      ...SHOUTS,
      ...FLOOD_SHOUTS,
      ...SURPRISES,
      ...[...NO_COFFEE, ...PRAISES],
      ...["checksOut", "checksOutAgain", "leavesKey"],
      // By who won't leave: see wontLeave.test.ts
      ...["wontLeave", "holdsOutForCoffee", "holdsOutForTowel"],
      ...["goesHappily", "sheetsAreGone", "givesIn"],
      // In place of a plain goodbye
      ...["goodbyeHappy", "goodbyeUnhappy"],
      // Of who comes home from a party, and of whom they wake
      ...[...SONG.loudly, ...SONG.softly, ...CHOIR_LINES, "saysSorry"],
      ...WOKEN_BY_NOISE,
      // Of Kevin Strand, and of whom his clocks wake
      ...[...WOKEN_BY_CLOCK, ...PRAISES_OF_CLOCKS],
      ...["needsRoomForClocks", "settledInWithClocks", "leavesOneClock"],
      // By who has vanished, asleep, and once they are up
      ...[...Object.values(MUMBLES), "taxiNow", "taxiGone"],
      // Said in passing
      ...[...Object.values(REMARKS), ...Object.values(CLUES)].flat(),
      ...DOOR_REMARKS,
      ...PORTRAIT_REMARKS,
      // By the night porter who is a guest
      ...PORTERS_LINES,
      // By a plumber
      ...["plumberOffers", "plumberHelpsHimself", "plumberAtWork"],
      ...["plumberDone", "plumberDoneWell", "madeItWorse"],
      ...Object.values(ANSWERS).map(({ fumbled }) => fumbled),
      // By Sally, the maid
      ...[...Object.values(GRUMBLES).flat(), "whatDidIMiss"],
      ...Object.values(OF_EXTRAS).flatMap(({ given, taken }) => [given, taken]),
      ...[...NOBODY_MADE_ANY, ...GUM, ...GLOATS, ...QUARREL_LINES],
      // By the bank's valuer
      ...Object.values(VALUER_LINES).flat(),
      // By who has reserved a room: see stepEnding.test.ts
      ...["hasReservation", "helpsHimself", "wontMind", "getsTheKids"],
      "sleptWell",
      // At the children: see uproar.test.ts
      ...[...CRIES, ...LOOKS_AT_THEM],
      ...QUARREL,
      // By a secret reviewer
      "notesIt",
      // By the health inspector
      ...["inspectorComes", ...Object.values(NOTES)],
      ...["inspectorChats", "inspectorChatsOn", "inspectorDrinks"],
      ...["inspectorSeesThrough", "inspectorHadCoffee"],
      ...Object.values(VERDICTS),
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
