import { NEEDS_ROOM, plain } from "../answered"
import type { Line } from "../dialogue"

/*
 * What is said by Dot Marsh, who drives the only taxi, and by guests of hers: see dot.ts, and
 * hints.ts for what she tells of the next beat of any story.
 */

export type DotLineId =
  | "dotAsksOfHat"
  | "dotAsksOfOther"
  | "dotIsTold"
  | "dotRespectsThat"
  | "dotIsQuiet"
  | "dotIsBroke"
  | "dotIsBrokeLyle"
  | "dotIsBrokePoor"
  | "dotIsBrokePoorLyle"
  | "dotGetsMoney"
  | "dotGetsLyle"
  | "dotWalks"
  | "dotPaysMoney"
  | "dotPaysInKind"
  | "dotBringsOther"
  | "fareArrives"
  | "fareLeaves"
  | "otherArrives"
  | "otherLeaves"
  | "dotArrives"
  | "dotAsksPrice"
  | "dotIsTouched"
  | "dotPaysUsual"
  | "dotLeaves"
  | "dotLeavesFree"
  | "taxiSign"
  | "hintsHat"
  | "hintsCall"
  | "hintsBothPells"
  | "hintsBrown"
  | "hintsAlibi"
  | "hintsPell"
  | "hintsBusiness"
  | "hintsSuitcases"
  | "hintsCarKeys"
  | "hintsOstranders"
  | "hintsNeil"
  | "hintsCarla"
  | "hintsBothAgain"
  | "hintsWedding"
  | "hintsFriends"
  | "hintsStrangers"
  | "hintsJoan"
  | "hintsGrandmother"
  | "hintsCasserole"
  | "hintsOffer"
  | "hintsStays"
  | "hintsLeaves"
  | "hintsIda"
  | "hintsIdaAgain"
  | "hintsIdaKnows"
  | "hintsBank"
  | "hintsLetter"
  | "hintsCrewe"
  | "hintsNovel"
  | "hintsDot"
  | "hintsNoise"
  | "hintsPaysBack"
  | "hintsLastRide"

/** What a player can answer to them, which no other line has. */
export type DotChoiceId =
  | "tellDot"
  | "noGuestTalk"
  | "lendMoney"
  | "lyleCanLook"
  | "noTaxiHelp"
  | "onTheHouse"
  | "usualPrice"

/** Those that nobody has to be asked for: the rest are answers. */
export const DOT_OPENINGS: readonly DotLineId[] = [
  "dotAsksOfHat",
  "dotAsksOfOther",
  "dotIsQuiet",
  "dotIsBroke",
  "dotIsBrokeLyle",
  "dotIsBrokePoor",
  "dotIsBrokePoorLyle",
  "dotPaysMoney",
  "dotPaysInKind",
  "dotBringsOther",
  "fareArrives",
  "fareLeaves",
  "otherArrives",
  "otherLeaves",
  "dotArrives",
  "dotAsksPrice",
  "dotLeaves",
  "dotLeavesFree",
  "taxiSign",
  "hintsHat",
  "hintsCall",
  "hintsBothPells",
  "hintsBrown",
  "hintsAlibi",
  "hintsPell",
  "hintsBusiness",
  "hintsSuitcases",
  "hintsCarKeys",
  "hintsOstranders",
  "hintsNeil",
  "hintsCarla",
  "hintsBothAgain",
  "hintsWedding",
  "hintsFriends",
  "hintsStrangers",
  "hintsJoan",
  "hintsGrandmother",
  "hintsCasserole",
  "hintsOffer",
  "hintsStays",
  "hintsLeaves",
  "hintsIda",
  "hintsIdaAgain",
  "hintsIdaKnows",
  "hintsBank",
  "hintsLetter",
  "hintsCrewe",
  "hintsNovel",
  "hintsDot",
  "hintsNoise",
  "hintsPaysBack",
  "hintsLastRide",
]

export const DOT_LINES: Readonly<Record<DotLineId, Line>> = {
  dotAsksOfHat: {
    sentences: [38, 37, 27],
    choices: [
      { id: "tellDot", next: "dotIsTold" },
      { id: "noGuestTalk", next: "dotRespectsThat" },
    ],
    isStopped: true,
  },
  dotAsksOfOther: {
    sentences: [40, 36, 22],
    choices: [
      { id: "tellDot", next: "dotIsTold" },
      { id: "noGuestTalk", next: "dotRespectsThat" },
    ],
    isStopped: true,
  },
  dotIsTold: { ...plain(11, 24, 17), isStopped: true },
  dotRespectsThat: { ...plain(11, 19), isStopped: true },
  dotIsQuiet: { ...plain(16, 35), isStopped: true },
  dotIsBroke: {
    sentences: [32, 29],
    choices: [
      { id: "lendMoney", next: "dotGetsMoney" },
      { id: "noTaxiHelp", next: "dotWalks" },
    ],
    isStopped: true,
  },
  dotIsBrokeLyle: {
    sentences: [32, 44],
    choices: [
      { id: "lendMoney", next: "dotGetsMoney" },
      { id: "lyleCanLook", next: "dotGetsLyle" },
      { id: "noTaxiHelp", next: "dotWalks" },
    ],
    isStopped: true,
  },
  dotIsBrokePoor: {
    sentences: [32, 40],
    choices: [{ id: "noTaxiHelp", next: "dotWalks" }],
    isStopped: true,
  },
  dotIsBrokePoorLyle: {
    sentences: [33, 35],
    choices: [
      { id: "lyleCanLook", next: "dotGetsLyle" },
      { id: "noTaxiHelp", next: "dotWalks" },
    ],
    isStopped: true,
  },
  dotGetsMoney: { ...plain(20, 22), isStopped: true },
  dotGetsLyle: { ...plain(28, 25), isStopped: true },
  dotWalks: { ...plain(15, 27), isStopped: true },
  dotPaysMoney: { ...plain(42, 39), isStopped: true },
  dotPaysInKind: { ...plain(38, 32), isStopped: true },
  dotBringsOther: { ...plain(20, 43), isStopped: true },
  fareArrives: { ...NEEDS_ROOM, sentences: [25, 41] },
  fareLeaves: plain(17, 25),
  otherArrives: { ...NEEDS_ROOM, sentences: [24, 31] },
  otherLeaves: plain(22, 36),
  dotArrives: { ...NEEDS_ROOM, sentences: [41, 33] },
  dotAsksPrice: {
    sentences: [28, 25],
    choices: [
      { id: "onTheHouse", next: "dotIsTouched" },
      { id: "usualPrice", next: "dotPaysUsual" },
    ],
    isStopped: true,
  },
  dotIsTouched: { ...plain(31, 43), isStopped: true },
  dotPaysUsual: { ...plain(12, 33), isStopped: true },
  dotLeaves: plain(41, 15),
  dotLeavesFree: plain(39, 41),
  taxiSign: { ...plain(35, 37), isStopped: true },
  hintsHat: { ...plain(37, 32), isStopped: true },
  hintsCall: { ...plain(37, 28), isStopped: true },
  hintsBothPells: { ...plain(39, 37), isStopped: true },
  hintsBrown: { ...plain(38, 33), isStopped: true },
  hintsAlibi: { ...plain(40, 13), isStopped: true },
  hintsPell: { ...plain(21, 43), isStopped: true },
  hintsBusiness: { ...plain(41, 28), isStopped: true },
  hintsSuitcases: { ...plain(36, 36), isStopped: true },
  hintsCarKeys: { ...plain(37, 37), isStopped: true },
  hintsOstranders: { ...plain(36, 38), isStopped: true },
  hintsNeil: { ...plain(30, 44), isStopped: true },
  hintsCarla: { ...plain(39, 28), isStopped: true },
  hintsBothAgain: { ...plain(35, 37), isStopped: true },
  hintsWedding: { ...plain(37, 34), isStopped: true },
  hintsFriends: { ...plain(36, 37), isStopped: true },
  hintsStrangers: { ...plain(31, 11), isStopped: true },
  hintsJoan: { ...plain(39, 22), isStopped: true },
  hintsGrandmother: { ...plain(21, 29), isStopped: true },
  hintsCasserole: { ...plain(29, 25), isStopped: true },
  hintsOffer: { ...plain(34, 30), isStopped: true },
  hintsStays: { ...plain(35, 32), isStopped: true },
  hintsLeaves: { ...plain(41, 41), isStopped: true },
  hintsIda: { ...plain(23, 24), isStopped: true },
  hintsIdaAgain: { ...plain(29, 32), isStopped: true },
  hintsIdaKnows: { ...plain(40, 32), isStopped: true },
  hintsBank: { ...plain(36, 25), isStopped: true },
  hintsLetter: { ...plain(38, 32), isStopped: true },
  hintsCrewe: { ...plain(30, 31), isStopped: true },
  hintsNovel: { ...plain(44, 27), isStopped: true },
  hintsDot: { ...plain(17, 34), isStopped: true },
  hintsNoise: { ...plain(28, 33), isStopped: true },
  hintsPaysBack: { ...plain(30, 22), isStopped: true },
  hintsLastRide: { ...plain(29, 19), isStopped: true },
}
