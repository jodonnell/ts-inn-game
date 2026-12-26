import { plain } from "../answered"
import type { Line } from "../dialogue"

/*
 * What is said in the story of Sally and Lyle: to each other as they meet, see quarrels.ts, and to
 * players, see staff.ts.
 */

export type StaffLineId =
  | "lyleSeesSpot"
  | "sallyLeftSpot"
  | "lyleAsksWhatFor"
  | "sallyForCompany"
  | "sallyHasBucket"
  | "lyleWasInWay"
  | "sallyWasInCloset"
  | "lyleWasFast"
  | "sallyAsksHowLong"
  | "lyleSaysTomorrow"
  | "sallyAsksTomorrow"
  | "sallyMissesJoan"
  | "lyleNotAnymore"
  | "sallyNamesJoan"
  | "sallyAsksWhere"
  | "lyleHasTruck"
  | "sallyWasOnBus"
  | "lyleInSpirit"
  | "lyleOnLadder"
  | "sallyOnBreak"
  | "lyleOnTop"
  | "sallyDontBeLong"
  | "lyleLastCoffee"
  | "sallyKnowsThat"
  | "lyleIsThirsty"
  | "sallySawHimLean"
  | "lyleDontWalk"
  | "sallyWalkedThere"
  | "lyleWhatWasWrong"
  | "sallyAsksPay"
  | "lyleGentleman"
  | "sallySoTellMe"
  | "lylePraisesBed"
  | "sallyWhatWants"
  | "lyleJustWell"
  | "sallyGetOut"
  | "sallyCalls"
  | "lyleCalls"
  | "sallyAsksForJoan"
  | "sallyIsPleased"
  | "sallyMindsJoan"
  | "lyleAsksOfWeb"
  | "lyleLeavesWeb"
  | "lyleSweepsWeb"
  | "cardOfLyle"
  | "cardIsPaid"
  | "cardIsUnpaid"
  | "sallyAsksOfLyle"
  | "sallyAsksWhich"
  | "sallyIsntAsking"
  | "lyleIsBack"
  | "lyleOfHer"
  | "lyleOfBoards"
  | "sallyMadeTooMuch"
  | "sallyNeverMadeIt"
  | "sallyIsBusy"
  | "lyleHadFood"
  | "lyleOnSalt"
  | "lyleThanksInn"
  | "vanManOffers"
  | "pellOffers"
  | "lyleHasOffer"
  | "lyleGetsRaise"
  | "lyleIsOff"
  | "lyleOfSally"
  | "sallyHearsKindly"
  | "sallyWillTalk"
  | "sallyHearsCoolly"
  | "sallyWontTalk"
  | "lyleStillHasOffer"
  | "lyleHasTools"
  | "sallyMindStep"
  | "sallyHasComb"
  | "sallyHangsComb"
  | "sallyWontSendComb"
  | "combOnBoard"

/** What a player can answer to them, which no other line has. */
export type StaffChoiceId =
  | "onTheBoard"
  | "sendItOn"
  | "payMore"
  | "letHimGo"
  | "askSally"
  | "talkToHim"
  | "takeIt"
  | "whyNotYou"
  | "sallyMadeIt"
  | "fromTheInn"
  | "payForDay"
  | "noWorkNoPay"
  | "grandmotherDied"
  | "notComing"
  | "soSorry"
  | "boardsAreWaiting"
  | "joanCanStay"
  | "itIsACobweb"
  | "leaveThatOne"
  | "sweepIt"

/** Those that nobody has to be asked for: the rest are answers. */
export const STAFF_OPENINGS: readonly StaffLineId[] = [
  "lyleSeesSpot",
  "sallyLeftSpot",
  "lyleAsksWhatFor",
  "sallyForCompany",
  "sallyHasBucket",
  "lyleWasInWay",
  "sallyWasInCloset",
  "lyleWasFast",
  "sallyAsksHowLong",
  "lyleSaysTomorrow",
  "sallyAsksTomorrow",
  "sallyMissesJoan",
  "lyleNotAnymore",
  "sallyNamesJoan",
  "sallyAsksWhere",
  "lyleHasTruck",
  "sallyWasOnBus",
  "lyleInSpirit",
  "lyleOnLadder",
  "sallyOnBreak",
  "lyleOnTop",
  "sallyDontBeLong",
  "lyleLastCoffee",
  "sallyKnowsThat",
  "lyleIsThirsty",
  "sallySawHimLean",
  "lyleDontWalk",
  "sallyWalkedThere",
  "lyleWhatWasWrong",
  "sallyAsksPay",
  "lyleGentleman",
  "sallySoTellMe",
  "lylePraisesBed",
  "sallyWhatWants",
  "lyleJustWell",
  "sallyGetOut",
  "sallyCalls",
  "lyleCalls",
  "sallyAsksForJoan",
  "lyleAsksOfWeb",
  "cardOfLyle",
  "sallyAsksOfLyle",
  "lyleIsBack",
  "sallyMadeTooMuch",
  "lyleHadFood",
  "vanManOffers",
  "pellOffers",
  "lyleHasOffer",
  "sallyHearsKindly",
  "sallyHearsCoolly",
  "lyleStillHasOffer",
  "lyleHasTools",
  "sallyMindStep",
  "sallyHasComb",
  "combOnBoard",
]

export const STAFF_LINES: Readonly<Record<StaffLineId, Line>> = {
  lyleSeesSpot: plain(28),
  sallyLeftSpot: plain(33),
  lyleAsksWhatFor: plain(10),
  sallyForCompany: plain(9),
  sallyHasBucket: plain(29),
  lyleWasInWay: plain(18),
  sallyWasInCloset: plain(21),
  lyleWasFast: plain(36),
  sallyAsksHowLong: plain(26),
  lyleSaysTomorrow: plain(18),
  sallyAsksTomorrow: plain(26),
  sallyMissesJoan: plain(32),
  lyleNotAnymore: plain(12),
  sallyNamesJoan: plain(18),
  sallyAsksWhere: plain(28),
  lyleHasTruck: plain(29),
  sallyWasOnBus: plain(34),
  lyleInSpirit: plain(34),
  lyleOnLadder: plain(32),
  sallyOnBreak: plain(21),
  lyleOnTop: { ...plain(28), isShouted: true },
  sallyDontBeLong: plain(19),
  lyleLastCoffee: plain(25),
  sallyKnowsThat: plain(9),
  lyleIsThirsty: plain(26),
  sallySawHimLean: plain(28),
  lyleDontWalk: plain(40),
  sallyWalkedThere: plain(35),
  lyleWhatWasWrong: plain(30),
  sallyAsksPay: plain(27),
  lyleGentleman: plain(32),
  sallySoTellMe: plain(32),
  lylePraisesBed: plain(34),
  sallyWhatWants: plain(17),
  lyleJustWell: plain(29),
  sallyGetOut: plain(26),
  sallyCalls: plain(17),
  lyleCalls: plain(24),
  sallyAsksForJoan: {
    sentences: [34, 14],
    choices: [
      { id: "joanCanStay", next: "sallyIsPleased" },
      { id: "itIsACobweb", next: "sallyMindsJoan" },
    ],
    isStopped: true,
  },
  sallyIsPleased: { ...plain(32), isStopped: true },
  sallyMindsJoan: { ...plain(30, 29), isStopped: true },
  lyleAsksOfWeb: {
    sentences: [38, 11],
    choices: [
      { id: "leaveThatOne", next: "lyleLeavesWeb" },
      { id: "sweepIt", next: "lyleSweepsWeb" },
    ],
    isStopped: true,
  },
  lyleLeavesWeb: { ...plain(33), isStopped: true },
  lyleSweepsWeb: { ...plain(27), isStopped: true },
  cardOfLyle: {
    sentences: [28, 19],
    choices: [
      { id: "payForDay", next: "cardIsPaid" },
      { id: "noWorkNoPay", next: "cardIsUnpaid" },
    ],
    isStopped: true,
  },
  cardIsPaid: { ...plain(29), isStopped: true },
  cardIsUnpaid: { ...plain(32), isStopped: true },
  sallyAsksOfLyle: {
    sentences: [17, 26],
    choices: [
      { id: "grandmotherDied", next: "sallyAsksWhich" },
      { id: "notComing", next: "sallyIsntAsking" },
    ],
    isStopped: true,
  },
  sallyAsksWhich: { ...plain(15, 18), isStopped: true },
  sallyIsntAsking: { ...plain(23, 28), isStopped: true },
  lyleIsBack: {
    sentences: [22, 23],
    choices: [
      { id: "soSorry", next: "lyleOfHer" },
      { id: "boardsAreWaiting", next: "lyleOfBoards" },
    ],
    isStopped: true,
  },
  lyleOfHer: { ...plain(25, 34), isStopped: true },
  lyleOfBoards: { ...plain(21, 17), isStopped: true },
  sallyMadeTooMuch: {
    sentences: [20, 28, 30],
    choices: [
      { id: "takeIt", next: "sallyNeverMadeIt" },
      { id: "whyNotYou", next: "sallyIsBusy" },
    ],
    isStopped: true,
  },
  sallyNeverMadeIt: { ...plain(18, 21), isStopped: true },
  sallyIsBusy: { ...plain(24, 23), isStopped: true },
  lyleHadFood: {
    sentences: [27, 29],
    choices: [
      { id: "sallyMadeIt", next: "lyleOnSalt" },
      { id: "fromTheInn", next: "lyleThanksInn" },
    ],
    isStopped: true,
  },
  lyleOnSalt: { ...plain(16, 31), isStopped: true },
  lyleThanksInn: { ...plain(34, 35), isStopped: true },
  vanManOffers: { ...plain(32, 30, 32), isByPhone: true, isStopped: true },
  pellOffers: { ...plain(21, 37, 35), isByPhone: true, isStopped: true },
  lyleHasOffer: {
    sentences: [31, 19, 15],
    choices: [
      { id: "payMore", next: "lyleGetsRaise" },
      { id: "letHimGo", next: "lyleIsOff" },
      { id: "askSally", next: "lyleOfSally" },
    ],
    isStopped: true,
  },
  lyleGetsRaise: { ...plain(17, 28), isStopped: true },
  lyleIsOff: { ...plain(24, 31), isStopped: true },
  lyleOfSally: { ...plain(4, 24), isStopped: true },
  sallyHearsKindly: {
    sentences: [11, 20],
    choices: [{ id: "talkToHim", next: "sallyWillTalk" }],
    isStopped: true,
  },
  sallyWillTalk: { ...plain(25, 32), isStopped: true },
  sallyHearsCoolly: {
    sentences: [23, 15],
    choices: [{ id: "talkToHim", next: "sallyWontTalk" }],
    isStopped: true,
  },
  sallyWontTalk: { ...plain(22, 23), isStopped: true },
  lyleStillHasOffer: {
    sentences: [27, 29],
    choices: [
      { id: "payMore", next: "lyleGetsRaise" },
      { id: "letHimGo", next: "lyleIsOff" },
    ],
    isStopped: true,
  },
  lyleHasTools: { ...plain(24), isStopped: true },
  sallyMindStep: { ...plain(30), isStopped: true },
  sallyHasComb: {
    sentences: [22, 20, 15],
    choices: [
      { id: "onTheBoard", next: "sallyHangsComb" },
      { id: "sendItOn", next: "sallyWontSendComb" },
    ],
    isStopped: true,
  },
  sallyHangsComb: { ...plain(17, 31), isStopped: true },
  sallyWontSendComb: { ...plain(24, 25), isStopped: true },
  combOnBoard: { ...plain(30, 21), isStopped: true },
}
