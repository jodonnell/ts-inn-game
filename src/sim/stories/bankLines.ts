import { NEEDS_ROOM, plain } from "../answered"
import type { Line } from "../dialogue"

/*
 * What is said in the story of the bank, by Prudence Tull and her director: see bank.ts.
 * What they write is in letters.ts.
 */

export type BankLineId =
  | "prudenceArrives"
  | "prudenceIsHurt"
  | "prudenceReadsFirst"
  | "prudenceReadsSecond"
  | "prudenceReadsCoops"
  | "prudenceSoftens"
  | "prudenceSharpens"
  | "prudenceBlooms"
  | "prudenceLeaves"
  | "creweComes"
  | "creweWaits"
  | "creweAsks"
  | "creweAsksOwed"
  | "creweBelieves"
  | "crewePays"
  | "creweSeesBooks"
  | "creweSeesHole"
  | "creweIsDisgusted"
  | "prudenceMovesIn"
  | "prudenceIsStuck"
  | "prudenceDidThat"
  | "prudenceSuspects"
  | "prudenceIsDone"

/** What a player can answer to them, which no other line has. */
export type BankChoiceId =
  | "itHurt"
  | "tooMild"
  | "coopsWereGood"
  | "readsLikeNovel"
  | "coverForHer"
  | "nameHer"
  | "showBooks"
  | "theDirector"
  | "nobodyHere"

/** Those that nobody has to be asked for: the rest are answers. */
export const BANK_OPENINGS: readonly BankLineId[] = [
  "prudenceArrives",
  "prudenceIsHurt",
  "prudenceReadsFirst",
  "prudenceReadsSecond",
  "prudenceReadsCoops",
  "prudenceLeaves",
  "creweComes",
  "creweWaits",
  "creweAsks",
  "creweAsksOwed",
  "creweIsDisgusted",
  "prudenceMovesIn",
  "prudenceIsStuck",
  "prudenceIsDone",
]

export const BANK_LINES: Readonly<Record<BankLineId, Line>> = {
  prudenceArrives: { ...NEEDS_ROOM, sentences: [35, 43] },
  prudenceIsHurt: {
    sentences: [42, 30, 18],
    choices: [
      { id: "itHurt", next: "prudenceSoftens" },
      { id: "tooMild", next: "prudenceSharpens" },
      { id: "coopsWereGood", next: "prudenceBlooms" },
    ],
    isStopped: true,
  },
  prudenceReadsFirst: {
    sentences: [45, 33],
    choices: [
      { id: "itHurt", next: "prudenceSoftens" },
      { id: "tooMild", next: "prudenceSharpens" },
      { id: "readsLikeNovel", next: "prudenceBlooms" },
    ],
    isStopped: true,
  },
  prudenceReadsSecond: {
    sentences: [20, 26, 17],
    choices: [
      { id: "itHurt", next: "prudenceSoftens" },
      { id: "tooMild", next: "prudenceSharpens" },
      { id: "readsLikeNovel", next: "prudenceBlooms" },
    ],
    isStopped: true,
  },
  prudenceReadsCoops: {
    sentences: [31, 12],
    choices: [
      { id: "itHurt", next: "prudenceSoftens" },
      { id: "tooMild", next: "prudenceSharpens" },
      { id: "coopsWereGood", next: "prudenceBlooms" },
    ],
    isStopped: true,
  },
  prudenceSoftens: { ...plain(8, 45), isStopped: true },
  prudenceSharpens: { ...plain(5, 28), isStopped: true },
  prudenceBlooms: { ...plain(28, 39, 43), isStopped: true },
  prudenceLeaves: plain(32, 25),
  creweComes: plain(16, 33),
  creweWaits: { ...plain(25, 21), isStopped: true },
  creweAsks: {
    sentences: [28, 39, 7],
    choices: [
      { id: "coverForHer", next: "creweBelieves" },
      { id: "nameHer", next: "crewePays" },
      { id: "showBooks", next: "creweSeesBooks" },
    ],
    isStopped: true,
  },
  creweAsksOwed: {
    sentences: [42, 39, 7],
    choices: [
      { id: "coverForHer", next: "creweBelieves" },
      { id: "nameHer", next: "crewePays" },
      { id: "showBooks", next: "creweSeesHole" },
    ],
    isStopped: true,
  },
  creweBelieves: { ...plain(42, 13), isStopped: true },
  crewePays: { ...plain(35, 44), isStopped: true },
  creweSeesBooks: { ...plain(16, 29, 36), isStopped: true },
  creweSeesHole: { ...plain(28, 37), isStopped: true },
  creweIsDisgusted: { ...plain(39, 25, 37), isStopped: true },
  prudenceMovesIn: { ...NEEDS_ROOM, sentences: [42, 35, 12] },
  prudenceIsStuck: {
    sentences: [36, 32],
    choices: [
      { id: "theDirector", next: "prudenceDidThat" },
      { id: "nobodyHere", next: "prudenceSuspects" },
    ],
    isStopped: true,
  },
  prudenceDidThat: { ...plain(24, 25), isStopped: true },
  prudenceSuspects: { ...plain(25, 16), isStopped: true },
  prudenceIsDone: plain(36, 23),
}
