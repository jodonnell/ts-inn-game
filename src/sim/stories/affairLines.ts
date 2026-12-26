import { NEEDS_ROOM, plain } from "../answered"
import type { Line } from "../dialogue"

/*
 * What is said in the affair: by Gordon Pell under each of his names, by Bianca, who is his
 * consultant, and by Helen Pell. See affair.ts.
 */

export type AffairLineId =
  | "smithArrives"
  | "smithAsks"
  | "smithPays"
  | "smithSighs"
  | "smithLeaves"
  | "biancaArrives"
  | "biancaLeaves"
  | "biancaNoShow"
  | "itsABrochure"
  | "smithGetsEarring"
  | "helenPhones"
  | "helenBelieves"
  | "helenUnderstands"
  | "helenIsTold"
  | "jonesArrives"
  | "helenArrives"
  | "helenArrivesKnowing"
  | "helenSits"
  | "helenDoubts"
  | "helenGivesUp"
  | "biancaIsBack"
  | "biancaGoesUp"
  | "biancaWaits"
  | "biancaAgain"
  | "biancaGoesHome"
  | "helenAsks"
  | "helenIsAtEase"
  | "helenKnows"
  | "helenEnjoys"
  | "helenGetsEarring"
  | "helenCollides"
  | "helenSeesEarrings"
  | "helenLeavesTold"
  | "helenLeavesSecret"
  | "helenLeavesCollided"
  | "biancaIsCaught"
  | "gordonIsFine"
  | "gordonEnjoys"
  | "gordonIsWarned"
  | "gordonIsCaught"
  | "gordonIsThrownOut"
  | "gordonWantsMoney"
  | "gordonIsPaid"
  | "gordonIsRefused"
  | "gordonOnSettee"
  | "gordonLeavesCollided"
  | "gordonTips"
  | "gordonBooks"
  | "gordonIsBooked"
  | "gordonSulks"
  | "brownArrives"
  | "brownArrivesSulking"
  | "brownIsPleased"
  | "brownIsHurt"
  | "brownLeaves"
  | "gordonOffers"
  | "gordonIsSaved"
  | "gordonHopes"
  | "helenAsksAgain"
  | "helenHangsUp"
  | "helenHopedSooner"
  | "helenKnowsAlready"
  | "helenComesBack"
  | "helenGetsRoom"
  | "helenSeesRoom"
  | "helenSleptWell"
  | "helenSleptElsewhere"
  | "helenOnBusiness"
  | "helenLeavesBusiness"
  | "buyerOneArrives"
  | "buyerTwoArrives"
  | "pellArrives"
  | "pellSettles"
  | "pellLeaves"
  | "pellIsAlone"
  | "helenForKeys"
  | "helenTakesKeys"
  | "helenWaits"
  | "helenIsWaiting"
  | "helenGivesUpKeys"
  | "gordonIsUp"
  | "gordonTalks"
  | "helenListens"
  | "gordonGoesOn"
  | "helenGoesOn"
  | "helenDrivesHome"
  | "gordonDrivesBehind"
  | "gordonAsUsual"
  | "gordonLeavesAgain"
  | "helenAsUsual"
  | "helenLeavesAgain"
  | "biancaIsGuest"
  | "biancaIsOff"
  | "biancaSlept"
  | "cardFromGreen"
  | "cardOfGlass"
  | "cardFromHelenQuiet"
  | "cardFromGordonAlone"
  | "cardFromBoth"
  | "cardOfBed"
  | "cardFromHelen"
  | "cardOfLake"

/** What a player can answer to them, which no other line has. */
export type AffairChoiceId =
  | "keepBest"
  | "noKeeping"
  | "takeSixty"
  | "noLie"
  | "conference"
  | "heWasHereAll"
  | "hereAreKeys"
  | "heIsAsleep"
  | "enjoyTheQuiet"
  | "jonesEnjoys"
  | "heIsHere"
  | "showEarring"
  | "wifeIsHere"
  | "giveItBack"
  | "keepIt"
  | "mustBeMistake"
  | "goRightUp"
  | "pleaseWait"
  | "nobodyByThatName"
  | "heWasHere"
  | "ofCourse"
  | "noGossip"

/** Those that nobody has to be asked for: the rest are answers. */
export const AFFAIR_OPENINGS: readonly AffairLineId[] = [
  "smithArrives",
  "smithAsks",
  "smithLeaves",
  "biancaArrives",
  "biancaLeaves",
  "biancaNoShow",
  "itsABrochure",
  "smithGetsEarring",
  "helenPhones",
  "jonesArrives",
  "helenArrives",
  "helenArrivesKnowing",
  "helenSits",
  "helenGivesUp",
  "biancaIsBack",
  "biancaAgain",
  "biancaGoesHome",
  "helenAsks",
  "helenIsAtEase",
  "helenCollides",
  "helenSeesEarrings",
  "helenLeavesTold",
  "helenLeavesSecret",
  "helenLeavesCollided",
  "biancaIsCaught",
  "gordonIsFine",
  "gordonIsCaught",
  "gordonIsThrownOut",
  "gordonWantsMoney",
  "gordonOnSettee",
  "gordonLeavesCollided",
  "gordonTips",
  "gordonBooks",
  "brownArrives",
  "brownArrivesSulking",
  "brownIsPleased",
  "brownIsHurt",
  "brownLeaves",
  "gordonOffers",
  "helenAsksAgain",
  "helenComesBack",
  "helenGetsRoom",
  "helenSeesRoom",
  "helenSleptWell",
  "helenSleptElsewhere",
  "helenOnBusiness",
  "helenLeavesBusiness",
  "buyerOneArrives",
  "buyerTwoArrives",
  "pellArrives",
  "pellSettles",
  "pellLeaves",
  "pellIsAlone",
  "helenForKeys",
  "helenIsWaiting",
  "helenGivesUpKeys",
  "gordonIsUp",
  "gordonTalks",
  "helenListens",
  "gordonGoesOn",
  "helenGoesOn",
  "helenDrivesHome",
  "gordonDrivesBehind",
  "gordonAsUsual",
  "gordonLeavesAgain",
  "helenAsUsual",
  "helenLeavesAgain",
  "biancaIsGuest",
  "biancaIsOff",
  "biancaSlept",
  "cardFromGreen",
  "cardOfGlass",
  "cardFromHelenQuiet",
  "cardFromGordonAlone",
  "cardFromBoth",
  "cardOfBed",
  "cardFromHelen",
  "cardOfLake",
]

export const AFFAIR_LINES: Readonly<Record<AffairLineId, Line>> = {
  smithArrives: { ...NEEDS_ROOM, sentences: [18, 19, 26] },
  smithAsks: {
    sentences: [21, 25],
    choices: [
      { id: "ofCourse", next: "smithPays" },
      { id: "noGossip", next: "smithSighs" },
    ],
    isStopped: true,
  },
  smithPays: { ...plain(14, 20), isStopped: true },
  smithSighs: { ...plain(21), isStopped: true },
  smithLeaves: plain(29),
  biancaArrives: plain(26, 18),
  biancaLeaves: plain(11, 20),
  biancaNoShow: plain(19, 21),
  itsABrochure: { ...plain(16, 19), isShouted: true },
  smithGetsEarring: plain(7, 32, 29),
  helenPhones: {
    sentences: [25, 27, 37],
    choices: [
      { id: "nobodyByThatName", next: "helenBelieves" },
      { id: "noGossip", next: "helenUnderstands" },
      { id: "heWasHere", next: "helenIsTold" },
    ],
    isByPhone: true,
  },
  helenBelieves: { ...plain(32), isByPhone: true },
  helenUnderstands: { ...plain(6, 37), isByPhone: true },
  helenIsTold: { ...plain(10, 29), isByPhone: true },
  jonesArrives: { ...NEEDS_ROOM, sentences: [24, 21] },
  helenArrives: { ...NEEDS_ROOM, sentences: [36, 25] },
  helenArrivesKnowing: { ...NEEDS_ROOM, sentences: [29, 24] },
  helenSits: {
    sentences: [22, 22],
    choices: [
      { id: "mustBeMistake", next: "helenDoubts" },
      { id: "heIsHere", next: "helenKnows" },
      { id: "showEarring", next: "helenGetsEarring", when: "hasEarring" },
    ],
    isStopped: true,
  },
  helenDoubts: { ...plain(34), isStopped: true },
  helenGivesUp: plain(27, 21),
  biancaIsBack: {
    sentences: [26, 20],
    choices: [
      { id: "goRightUp", next: "biancaGoesUp" },
      { id: "pleaseWait", next: "biancaWaits" },
    ],
    isStopped: true,
    isShouted: true,
  },
  biancaGoesUp: { ...plain(18), isStopped: true },
  biancaWaits: { ...plain(31), isStopped: true },
  biancaAgain: {
    sentences: [15, 18],
    choices: [
      { id: "goRightUp", next: "biancaGoesUp" },
      { id: "pleaseWait", next: "biancaWaits" },
    ],
    isStopped: true,
    isShouted: true,
  },
  biancaGoesHome: { ...plain(23, 22), isShouted: true },
  helenAsks: {
    sentences: [33, 11],
    choices: [
      { id: "enjoyTheQuiet", next: "helenEnjoys" },
      { id: "heIsHere", next: "helenKnows" },
      { id: "showEarring", next: "helenGetsEarring", when: "hasEarring" },
    ],
    isStopped: true,
  },
  helenIsAtEase: {
    sentences: [22, 30],
    choices: [
      { id: "enjoyTheQuiet", next: "helenEnjoys" },
      { id: "heIsHere", next: "helenKnows" },
      { id: "showEarring", next: "helenGetsEarring", when: "hasEarring" },
    ],
    isStopped: true,
  },
  helenKnows: { ...plain(15, 28), isStopped: true },
  helenEnjoys: { ...plain(25), isStopped: true },
  helenGetsEarring: { ...plain(30), isStopped: true },
  helenCollides: { ...plain(8), isShouted: true },
  helenSeesEarrings: { ...plain(25), isShouted: true },
  helenLeavesTold: plain(8, 27),
  helenLeavesSecret: plain(22, 20),
  helenLeavesCollided: plain(23, 19),
  biancaIsCaught: { ...plain(34), isShouted: true },
  gordonIsFine: {
    sentences: [35],
    choices: [
      { id: "jonesEnjoys", next: "gordonEnjoys" },
      { id: "wifeIsHere", next: "gordonIsWarned" },
    ],
    isStopped: true,
  },
  gordonEnjoys: { ...plain(23), isStopped: true },
  gordonIsWarned: { ...plain(19, 18), isStopped: true },
  gordonIsCaught: { ...plain(17, 13), isShouted: true },
  gordonIsThrownOut: plain(16, 13),
  gordonWantsMoney: {
    sentences: [37, 27],
    choices: [
      { id: "giveItBack", next: "gordonIsPaid", when: "canPayBack" },
      { id: "keepIt", next: "gordonIsRefused" },
    ],
    isStopped: true,
    isShouted: true,
  },
  gordonIsPaid: { ...plain(25), isStopped: true },
  gordonIsRefused: { ...plain(20, 16), isStopped: true },
  gordonOnSettee: { ...plain(16, 18), isStopped: true },
  gordonLeavesCollided: plain(29),
  gordonTips: plain(38),
  gordonBooks: {
    sentences: [30, 33, 19],
    choices: [
      { id: "keepBest", next: "gordonIsBooked" },
      { id: "noKeeping", next: "gordonSulks" },
    ],
    isByPhone: true,
  },
  gordonIsBooked: { ...plain(22), isByPhone: true },
  gordonSulks: { ...plain(33), isByPhone: true },
  brownArrives: { ...NEEDS_ROOM, sentences: [20, 24] },
  brownArrivesSulking: { ...NEEDS_ROOM, sentences: [26, 26] },
  brownIsPleased: plain(14, 24),
  brownIsHurt: plain(20, 24),
  brownLeaves: plain(27, 9),
  gordonOffers: {
    sentences: [22, 37, 31],
    choices: [
      { id: "takeSixty", next: "gordonIsSaved" },
      { id: "noLie", next: "gordonHopes" },
    ],
    isByPhone: true,
  },
  gordonIsSaved: { ...plain(30), isByPhone: true },
  gordonHopes: { ...plain(27), isByPhone: true },
  helenAsksAgain: {
    sentences: [20, 31, 25],
    choices: [
      { id: "conference", next: "helenHangsUp" },
      { id: "heWasHereAll", next: "helenHopedSooner" },
      { id: "noGossip", next: "helenKnowsAlready" },
    ],
    isByPhone: true,
  },
  helenHangsUp: { ...plain(17), isByPhone: true },
  helenHopedSooner: { ...plain(10, 28), isByPhone: true },
  helenKnowsAlready: { ...plain(17, 24), isByPhone: true },
  helenComesBack: { ...NEEDS_ROOM, sentences: [20, 31] },
  helenGetsRoom: plain(10, 26),
  helenSeesRoom: plain(16, 30),
  helenSleptWell: plain(21, 23),
  helenSleptElsewhere: plain(25, 20),
  helenOnBusiness: { ...NEEDS_ROOM, sentences: [32, 33] },
  helenLeavesBusiness: plain(22, 33),
  buyerOneArrives: { ...NEEDS_ROOM, sentences: [25, 33] },
  buyerTwoArrives: { ...NEEDS_ROOM, sentences: [32, 16] },
  pellArrives: { ...NEEDS_ROOM, sentences: [31, 32] },
  pellSettles: plain(24, 16),
  pellLeaves: plain(17, 20),
  pellIsAlone: plain(17, 27),
  helenForKeys: {
    sentences: [33],
    choices: [
      { id: "hereAreKeys", next: "helenTakesKeys" },
      { id: "heIsAsleep", next: "helenWaits" },
    ],
    isStopped: true,
    isShouted: true,
  },
  helenTakesKeys: { ...plain(32), isStopped: true },
  helenWaits: { ...plain(16), isStopped: true },
  helenIsWaiting: { ...plain(34), isStopped: true },
  helenGivesUpKeys: plain(31),
  gordonIsUp: { ...plain(7), isStopped: true },
  gordonTalks: plain(21),
  helenListens: plain(11),
  gordonGoesOn: plain(28),
  helenGoesOn: plain(21),
  helenDrivesHome: plain(25, 9),
  gordonDrivesBehind: plain(13),
  gordonAsUsual: { ...NEEDS_ROOM, sentences: [21, 26] },
  gordonLeavesAgain: plain(24),
  helenAsUsual: { ...NEEDS_ROOM, sentences: [25, 22] },
  helenLeavesAgain: plain(33),
  biancaIsGuest: { ...NEEDS_ROOM, sentences: [23, 27] },
  biancaIsOff: plain(27, 15),
  biancaSlept: plain(12, 17),
  cardFromGreen: { ...plain(33, 22, 6), isStopped: true },
  cardOfGlass: { ...plain(26, 30, 6), isStopped: true },
  cardFromHelenQuiet: { ...plain(22, 22, 11), isStopped: true },
  cardFromGordonAlone: { ...plain(35, 26), isStopped: true },
  cardFromBoth: { ...plain(27, 20, 11), isStopped: true },
  cardOfBed: { ...plain(34, 7), isStopped: true },
  cardFromHelen: { ...plain(30, 11), isStopped: true },
  cardOfLake: { ...plain(29, 30, 11), isStopped: true },
}
