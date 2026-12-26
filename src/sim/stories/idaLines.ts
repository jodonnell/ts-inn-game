import { NEEDS_ROOM, plain } from "../answered"
import type { Line } from "../dialogue"

/*
 * What is said in the story of Ida Thripp, who left something here in 1987: see ida.ts and
 * suitcase.ts.
 */

export type IdaLineId =
  | "idaArrives"
  | "idaHeardPhone"
  | "idaHeardNothing"
  | "idaForgot"
  | "idaSaysWall"
  | "idaLeavesFirst"
  | "idaArrivesAgain"
  | "idaSawSun"
  | "idaSawNoSun"
  | "idaWontSay"
  | "idaKnowsWall"
  | "idaLeavesAgain"
  | "idaArrivesKnowing"
  | "idaKnowsRoom"
  | "idaLeavesKnowing"
  | "idaAsUsual"
  | "idaLeavesRegular"
  | "idaHasCup"
  | "idaHasShoe"
  | "idaHasHat"
  | "idaGivesBack"
  | "idaKeepsIt"
  | "idaGetsCase"
  | "idaPaysPacked"
  | "idaPaysPoor"
  | "idaPaysLight"
  | "idaAsksForBus"
  | "idaIsReady"
  | "idaIsUnsure"
  | "idaIsOff"
  | "caseIsShut"
  | "caseStaysShut"
  | "caseInside"
  | "caseIsShutAgain"
  | "caseWithoutMoney"
  | "caseWithoutLetter"
  | "cardFromSea"
  | "cardFromFurther"

/** What a player can answer to them, which no other line has. */
export type IdaChoiceId =
  | "whatDidYouLeave"
  | "weWillLook"
  | "nerveForWhat"
  | "askBack"
  | "letHerKeep"
  | "busIsOutside"
  | "areYouSure"
  | "leaveItShut"
  | "openIt"
  | "shutItAgain"
  | "takeMoney"
  | "binLetter"

/** Those that nobody has to be asked for: the rest are answers. */
export const IDA_OPENINGS: readonly IdaLineId[] = [
  "idaArrives",
  "idaHeardPhone",
  "idaHeardNothing",
  "idaLeavesFirst",
  "idaArrivesAgain",
  "idaSawSun",
  "idaSawNoSun",
  "idaKnowsWall",
  "idaLeavesAgain",
  "idaArrivesKnowing",
  "idaKnowsRoom",
  "idaLeavesKnowing",
  "idaAsUsual",
  "idaLeavesRegular",
  "idaHasCup",
  "idaHasShoe",
  "idaHasHat",
  "idaGetsCase",
  "idaPaysPacked",
  "idaPaysPoor",
  "idaPaysLight",
  "idaAsksForBus",
  "idaIsOff",
  "caseIsShut",
  "cardFromSea",
  "cardFromFurther",
]

export const IDA_LINES: Readonly<Record<IdaLineId, Line>> = {
  idaArrives: { ...NEEDS_ROOM, sentences: [26, 28] },
  idaHeardPhone: {
    sentences: [40, 16],
    choices: [
      { id: "whatDidYouLeave", next: "idaForgot" },
      { id: "weWillLook", next: "idaSaysWall" },
    ],
    isStopped: true,
  },
  idaHeardNothing: {
    sentences: [30, 31],
    choices: [
      { id: "whatDidYouLeave", next: "idaForgot" },
      { id: "weWillLook", next: "idaSaysWall" },
    ],
    isStopped: true,
  },
  idaForgot: { ...plain(28, 26), isStopped: true },
  idaSaysWall: { ...plain(34, 20), isStopped: true },
  idaLeavesFirst: plain(15, 18),
  idaArrivesAgain: { ...NEEDS_ROOM, sentences: [33, 31] },
  idaSawSun: {
    sentences: [26, 21],
    choices: [
      { id: "nerveForWhat", next: "idaWontSay" },
      { id: "weWillLook", next: "idaSaysWall" },
    ],
    isStopped: true,
  },
  idaSawNoSun: {
    sentences: [30, 28],
    choices: [
      { id: "nerveForWhat", next: "idaWontSay" },
      { id: "weWillLook", next: "idaSaysWall" },
    ],
    isStopped: true,
  },
  idaWontSay: { ...plain(22, 34), isStopped: true },
  idaKnowsWall: { ...plain(17, 26, 25), isStopped: true },
  idaLeavesAgain: plain(23, 16),
  idaArrivesKnowing: { ...NEEDS_ROOM, sentences: [25, 34] },
  idaKnowsRoom: { ...plain(20, 30), isStopped: true },
  idaLeavesKnowing: plain(19, 36),
  idaAsUsual: { ...NEEDS_ROOM, sentences: [24, 40] },
  idaLeavesRegular: plain(27, 27),
  idaHasCup: {
    sentences: [12, 19],
    choices: [
      { id: "askBack", next: "idaGivesBack" },
      { id: "letHerKeep", next: "idaKeepsIt" },
    ],
    isStopped: true,
  },
  idaHasShoe: {
    sentences: [18, 20],
    choices: [
      { id: "askBack", next: "idaGivesBack" },
      { id: "letHerKeep", next: "idaKeepsIt" },
    ],
    isStopped: true,
  },
  idaHasHat: {
    sentences: [27, 27],
    choices: [
      { id: "askBack", next: "idaGivesBack" },
      { id: "letHerKeep", next: "idaKeepsIt" },
    ],
    isStopped: true,
  },
  idaGivesBack: { ...plain(17, 21), isStopped: true },
  idaKeepsIt: { ...plain(10, 32), isStopped: true },
  idaGetsCase: plain(11, 20),
  idaPaysPacked: plain(29, 29),
  idaPaysPoor: plain(20, 31),
  idaPaysLight: plain(39, 33),
  idaAsksForBus: {
    sentences: [32, 26],
    choices: [
      { id: "busIsOutside", next: "idaIsReady" },
      { id: "areYouSure", next: "idaIsUnsure" },
    ],
    isStopped: true,
  },
  idaIsReady: { ...plain(5, 33), isStopped: true },
  idaIsUnsure: { ...plain(3, 29), isStopped: true },
  idaIsOff: plain(14, 25),
  caseIsShut: {
    sentences: [36, 32],
    choices: [
      { id: "leaveItShut", next: "caseStaysShut" },
      { id: "openIt", next: "caseInside" },
    ],
    isStopped: true,
  },
  caseStaysShut: { ...plain(25), isStopped: true },
  caseInside: {
    sentences: [14, 33],
    choices: [
      { id: "shutItAgain", next: "caseIsShutAgain" },
      { id: "takeMoney", next: "caseWithoutMoney" },
      { id: "binLetter", next: "caseWithoutLetter" },
    ],
    isStopped: true,
  },
  caseIsShutAgain: { ...plain(43), isStopped: true },
  caseWithoutMoney: { ...plain(24, 11), isStopped: true },
  caseWithoutLetter: { ...plain(25, 21), isStopped: true },
  cardFromSea: { ...plain(33, 28), isStopped: true },
  cardFromFurther: { ...plain(27, 35), isStopped: true },
}
