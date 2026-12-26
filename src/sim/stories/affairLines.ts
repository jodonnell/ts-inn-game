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

/** What a player can answer to them, which no other line has. */
export type AffairChoiceId =
  | "enjoyYourStay"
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
      { id: "enjoyYourStay", next: "helenEnjoys" },
      { id: "heIsHere", next: "helenKnows" },
      { id: "showEarring", next: "helenGetsEarring", when: "hasEarring" },
    ],
    isStopped: true,
  },
  helenIsAtEase: {
    sentences: [22, 30],
    choices: [
      { id: "enjoyYourStay", next: "helenEnjoys" },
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
}
