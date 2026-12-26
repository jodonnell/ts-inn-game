import { NEEDS_ROOM, plain } from "../answered"
import type { Line } from "../dialogue"

/*
 * What is said in the story of the Ostranders: by Neil and Carla, once they come back. See
 * ostranders.ts.
 */

export type OstrandersLineId =
  | "neilIsBack"
  | "neilRemembers"
  | "neilGetsUmbrella"
  | "neilLeavesAlone"
  | "carlaIsBack"
  | "carlaAsks"
  | "carlaHears"
  | "carlaGuesses"
  | "carlaIsAnnoyed"
  | "carlaTakesUmbrella"
  | "carlaLeavesAlone"

/** What a player can answer to them, which no other line has. */
export type OstrandersChoiceId =
  "heAskedForRoom" | "notForMeToSay" | "heLookedWell"

/** Those that nobody has to be asked for: the rest are answers. */
export const OSTRANDERS_OPENINGS: readonly OstrandersLineId[] = [
  "neilIsBack",
  "neilRemembers",
  "neilGetsUmbrella",
  "neilLeavesAlone",
  "carlaIsBack",
  "carlaAsks",
  "carlaTakesUmbrella",
  "carlaLeavesAlone",
]

export const OSTRANDERS_LINES: Readonly<Record<OstrandersLineId, Line>> = {
  neilIsBack: { ...NEEDS_ROOM, sentences: [33, 21] },
  neilRemembers: plain(22, 37),
  neilGetsUmbrella: plain(29, 16),
  neilLeavesAlone: plain(16, 25),
  carlaIsBack: { ...NEEDS_ROOM, sentences: [24, 34] },
  carlaAsks: {
    sentences: [19, 27],
    choices: [
      { id: "heAskedForRoom", next: "carlaHears" },
      { id: "notForMeToSay", next: "carlaGuesses" },
      { id: "heLookedWell", next: "carlaIsAnnoyed" },
    ],
    isStopped: true,
    isShouted: true,
  },
  carlaHears: { ...plain(15, 20), isStopped: true },
  carlaGuesses: { ...plain(13), isStopped: true },
  carlaIsAnnoyed: { ...plain(8, 25), isStopped: true },
  carlaTakesUmbrella: plain(20, 20),
  carlaLeavesAlone: plain(25, 13),
}
