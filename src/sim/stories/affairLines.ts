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

/** What a player can answer to them, which no other line has. */
export type AffairChoiceId =
  "nobodyByThatName" | "heWasHere" | "ofCourse" | "noGossip"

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
}
