import { LINES_OF } from "@/src/sim/otherLobby"
import { PORTERS_LINES } from "@/src/sim/porter"
import { BELL_SHOUTS } from "@/src/sim/stuckBellHeard"
import { ABOUT_SHOWER } from "@/src/sim/hotWater"
import { describe, expect, it } from "vitest"
import {
  ASKS_DOWN,
  ASKS_FOR_LUGGAGE,
  THANKS_FOR_DOWN,
  THANKS_FOR_LUGGAGE,
} from "@/src/sim/awaiting"
import { PRAISES_OF_CLOCKS, WOKEN_BY_CLOCK } from "@/src/sim/alarmClocks"
import { PROOF_LINES } from "@/src/sim/claims"
import { CLEANER_LINES } from "@/src/sim/cleaners"
import { CLUES } from "@/src/sim/clues"
import { ASKS_TO_BOOK, COMES_FOR_ROOM } from "@/src/sim/booked"
import { CHOIR_LINES } from "@/src/sim/choir"
import { CLAIMS, WHEN_TOLD } from "@/src/sim/clocksBack"
import { BED_SHOUTS } from "@/src/sim/brokenBed"
import { CONFIG } from "@/src/sim/config"
import { ANSWERS } from "@/src/sim/plumberTalk"
import { OF_STORM } from "@/src/sim/fedUp"
import { LOOKS_AT_THEM } from "@/src/sim/lookingOut"
import { SAID_AT_NAP } from "@/src/sim/naps"
import { CRIES } from "@/src/sim/uproar"
import { REMARKED } from "@/src/sim/earlyGuest"
import { DIALOGUE } from "@/src/sim/dialogue"
import { IN_FOAM } from "@/src/sim/foamMinded"
import { DOG_LINES } from "@/src/sim/dog"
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
import { BAT, MOUSE, RUBBISH_SCREAMS } from "@/src/sim/fears"
import { MESSAGES } from "@/src/sim/messages"
import { BUS_LINES } from "@/src/sim/bus"
import { MINDS } from "@/src/sim/minding"
import { FLOOD_SHOUTS } from "@/src/sim/pileUp"
import { COZY, FREEZING } from "@/src/sim/cold"
import { COLD_ASKS } from "@/src/sim/phone"
import { SHOUTS } from "@/src/sim/outage"
import { SMELLS } from "@/src/sim/stench"
import { IN_STREET, LEAVING } from "@/src/sim/smokedOut"
import { SEANCE_LINES } from "@/src/sim/seance"
import { SURPRISES } from "@/src/sim/surprise"
import { PARTY_LINES } from "@/src/sim/surpriseParty"
import { QUARREL } from "@/src/sim/quarrel"
import {
  DOOR_REMARKS,
  EXCUSES,
  PORTRAIT_REMARKS,
  REMARKS,
} from "@/src/sim/passingBy"
import { OF_KEEPSAKES } from "@/src/sim/priscilla"
import { MUMBLES as SNORES } from "@/src/sim/vanished"
import { SONG, WOKEN_BY_NOISE } from "@/src/sim/singing"
import { STORY_OPENINGS } from "@/src/sim/stories/lines"
import { TREVOR_CRIES } from "@/src/sim/trevor"
import { CHANTS } from "@/src/sim/sitIn"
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
      ...["needsRoomByDay", "begsForRoom"],
      "comesToDie",
      ...["needsRoomToday", "turnedAwayToday", "assignedToday"],
      ...["needsRoomEarly", "dontMindMe", "waitsSeated"],
      ...[...Object.values(REMARKED), "writesItDown", "notOneCobweb"],
      ...["reassignedToday", "isBetterToday", "settledInToday"],
      "turnedAwayFull",
      // And of Percy Vale, the magician
      ...["percyArrives", "percyGetsKey", "percySettlesIn", "percyLeaves"],
      // Of a room that is reserved: see reservationKept.test.ts
      ...["bidsForRoom", "bidsAgain"],
      ...["asksForReserved", "asksForReservedAgain"],
      ...["needsRoomImpatient", "needsRoomAngry"],
      ...["callsOut", "callsOutAngry", "givesUp"],
      ...["getOut", "getOutAgain", "stillThere"],
      ...OUTBURSTS,
      ...MUMBLES,
      ...["wokeInHallway", "whoIsInMyBed"],
      ...shoutsWhileThere(),
      ...[...Object.values(BUS_LINES), ...RUBBISH_SCREAMS, "binRustles"],
      ...[...MOUSE.screams, ...BAT.screams],
      ...["putOutTheLight", "batComes", "sawBat", "batOut", "batOutAtOnce"],
      ...RING_LINES,
      ...["getItOut", "mouseComes", "sawMouse", "mouseOut", "mouseOutAtOnce"],
      ...[...SMELLS, "notSoClose", "isThatASkunk"],
      ...["moonOnLock", "starOnLock", "heartOnLock", "cloverOnLock"],
      ...["wrongKey", "stuckHello", "stuckWashing", "stuckHearsYou"],
      ...["stuckSoap", "stuckLivesHere", "stuckMeeting", "stuckTowels"],
      ...["outSoon", "outAtLast", "doorGaveWay"],
      ...IN_FOAM,
      ...["gooseBitMe", "rainsOnMyBed", "snowballHitMe"],
      // While the hot water is short: see hotWater.test.ts
      ...["asksToShower", ...ABOUT_SHOWER],
      ...["washerWakes", "washerKnocks", "washerPasses"],
      ...["toddlerRanOff", "toddlerIsBack", "toddlerWoreOut"],
      ...[...BED_SHOUTS, "bedIsHere", "bedIsHereLate", "takesYourBed"],
      "sawRaccoon",
      ...[...TREVOR_CRIES, "trevorFollows"],
      ...["trevorIsHome", "trevorWasChased", "trevorIsGone"],
      ...["whatIsThatNoise", "slippedOnEgg", "beesInMyRoom", "beesStungMe"],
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
      ...["neverMind", "isNotMyRoom", "isMyRoom"],
      ...["asksForTowel", "getsTowel", "getsTowelLate"],
      ...["saysToiletBlocked", "toiletWorks", "toiletWorksLate"],
      "enviesCoffee",
      ...["asksForCoffee", "getsCoffee", "getsCoffeeLate"],
      ...["leavesInAHurry", "bedIsTaken", "roomIsTaken", "whoAreYou"],
      ...["talksAtDesk", "wasInWrongRoom", "wantsAnother", "acceptsSorry"],
      ...["asksForSheets", "getsSheets", "getsSheetsLate"],
      ...["saysCobweb", "getsCobwebSwept", "getsCobwebSweptLate"],
      ...["saysBinIsFull", "getsBinEmptied", "getsBinEmptiedLate"],
      // By who phones from outside: see bookings.test.ts
      ...Object.values(ASKS_TO_BOOK),
      ...[...Object.values(COMES_FOR_ROOM), "turnedAwayBooked"],
      ...["lovesBreakfast", "breakfastIsBurnt", "breakfastIsLate"],
      ...["breakfastIsCold", "givesUpOnBreakfast"],
      ...["leftShoe", "cameForShoe", "waitsForShoe"],
      ...["getsShoe", "leavesWithoutShoe", "forgivesForShoe"],
      // By who looks for his wife, those he wakes, and her: see bob.test.ts
      ...["looksForJane", "youAreNotJane", "areYouJane", "softWall"],
      ...["wallWasSoft", "thereSheIs", "noJaneAtAll", "wasAsleep"],
      ...["notYourDoor", "noJaneHere", "tryNextDoor", "isHerBob", "lostBob"],
      // By who eats in the kitchen at night, and is caught: see cheese.test.ts
      ...["nobodyCounts", "oneMoreSlice", "asleepInAMinute"],
      ...["goesNowhere", "ateHalf", "ownsUp"],
      // By who waits in a lobby, and who is in another: see otherLobby.test.ts
      ...Object.values(LINES_OF).flatMap(({ first, again }) => [first, again]),
      ...["meetsInLobby", "worriesInLobby", "staysInLobby", "leavesLobby"],
      ...["isInAnother", "findsThem", "wasHereAllAlong"],
      // By whose mother is in a box: see mothersBox.test.ts
      ...["leftBox", "cameForBox", "waitsForBox"],
      ...["getsBox", "getsBoxCold", "fetchesMother"],
      ...["findsRoomMadeUp", "findsRoomNotMadeUp"],
      ...DOG_LINES,
      ...[...MINDS, "notMyLuggage"],
      ...OF_KEEPSAKES,
      ...Object.values(CLEANER_LINES).flatMap(
        ({ comes, done, idle, leaves }) => [comes, ...done, idle, leaves],
      ),
      ...[...ASKS_FOR_LUGGAGE, ...ASKS_DOWN, THANKS_FOR_DOWN],
      "phonesLuggageDown",
      ...Object.values(THANKS_FOR_LUGGAGE),
      "buysSnack",
      ...SHOUTS,
      ...[...COLD_ASKS, ...FREEZING, ...COZY],
      ...FLOOD_SHOUTS,
      ...["toiletErupts", "toiletGurgles", "slippersSwim"],
      ...SURPRISES,
      ...PARTY_LINES,
      ...[...LEAVING, ...IN_STREET],
      ...SEANCE_LINES,
      ...[...NO_COFFEE, ...PRAISES],
      ...["checksOut", "checksOutAgain", "leavesKey"],
      // By who won't leave: see wontLeave.test.ts
      ...["wontLeave", "holdsOutForCoffee", "holdsOutForTowel"],
      ...["goesHappily", "sheetsAreGone", "givesIn"],
      // Of who has a train to catch: see train.test.ts
      ...["callsTrain", "needsTrain", "offToTrain", "runsToTrain"],
      // In place of a plain goodbye
      ...["goodbyeHappy", "goodbyeUnhappy"],
      // Of who comes home from a party, and of whom they wake
      ...[
        ...SONG.loudly,
        ...SONG.softly,
        ...CHOIR_LINES,
        "saysSorry",
        "isTheOther",
      ],
      ...WOKEN_BY_NOISE,
      // Of Kevin Strand, and of whom his clocks wake
      ...[...WOKEN_BY_CLOCK, ...PRAISES_OF_CLOCKS],
      ...["needsRoomForClocks", "settledInWithClocks", "leavesOneClock"],
      // By who has vanished, asleep, and once they are up
      ...[...Object.values(SNORES), "taxiNow", "taxiGone"],
      // By who is an hour early
      ...[...CLAIMS, ...WHEN_TOLD, "foundOutTheTime"],
      // Said in passing
      ...[...Object.values(REMARKS), ...Object.values(CLUES)].flat(),
      ...[...DOOR_REMARKS, ...PORTRAIT_REMARKS, ...EXCUSES],
      // By the night porter who is a guest
      ...PORTERS_LINES,
      // In the bar: see barEvening.test.ts and barDrinks.test.ts
      ...["barCheers", "barHalf", "barLoud", "barDrunk"],
      ...["barCutOff", "barNobody"],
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
      // By those who are there for a wedding: see wedding.test.ts
      ...["weddingAsks", "weddingSeat", "weddingMud", "weddingFire"],
      ...["weddingCoffee", "weddingBegins", "weddingRing"],
      ...["weddingWed", "weddingNotReady", "weddingRuined"],
      // At the children: see uproar.test.ts
      ...[...CRIES, ...LOOKS_AT_THEM, ...SAID_AT_NAP],
      ...QUARREL,
      // By a secret reviewer
      "notesIt",
      // By the health inspector
      ...["inspectorComes", ...Object.values(NOTES)],
      ...["inspectorChats", "inspectorChatsOn", "inspectorDrinks"],
      ...["inspectorSeesThrough", "inspectorHadCoffee"],
      ...Object.values(VERDICTS),
      // By two who have booked the same room: see doubleBooked.test.ts
      ...["bookedRoom", "sitsDown", "sitsIn", "endsSitIn"],
      ...[...Object.values(PROOF_LINES), ...CHANTS],
      // By the Ostranders: see ostranders.test.ts
      "neilArrives",
      "carlaArrives",
      "neilTurnedAway",
      "carlaTurnedAway",
      "hearsHerNotSleeping",
      "snoreIsOpinion",
      "toStopCoughing",
      "toStopWhistling",
      "neilComplains",
      "carlaComplains",
      "neilIsPleased",
      "carlaIsPleased",
      "neilLeaves",
      "carlaLeaves",
      "neilLeavesCross",
      "carlaLeavesCross",
      "asksForHisTowel",
      "asksForHisCoffee",
      "asksForHisSheets",
      // Between two who aren't speaking: see notSpeaking.test.ts
      ...MESSAGES.flatMap(({ says, asks }) => [says, asks]),
      ...["wontSpeakFirst", "wantsMessenger", "wantsToHear"],
      ...["makesUp", "makesUpToo", "hadEnough", "hadEnoughToo"],
      ...OF_STORM,
      // In the stories of many days: see stories/
      ...STORY_OPENINGS,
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
