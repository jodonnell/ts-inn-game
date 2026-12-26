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
  | "neilComesAgain"
  | "carlaComesAgain"
  | "neilAsksIfAsleep"
  | "carlaSaysYes"
  | "neilIsToo"
  | "carlaMissesSnoring"
  | "neilOnWall"
  | "carlaOnWall"
  | "neilLeavesNear"
  | "carlaLeavesNear"
  | "neilLeavesFar"
  | "carlaLeavesFar"
  | "carlaWantsWedding"
  | "carlaDoesAgain"
  | "carlaKnewIt"
  | "neilAsFriend"
  | "carlaAsFriend"
  | "neilAsksHowSheSlept"
  | "carlaAsksHowHeSlept"
  | "carlaBringsNeil"
  | "neilIsNew"
  | "carlaLeavesNeil"
  | "neilIsNotHim"
  | "neilPhones"
  | "neilHearsTaller"
  | "neilHearsAlike"
  | "neilMightAsk"
  | "photoOfTwo"
  | "cardFromTownHall"
  | "cardOfTwoTables"
  | "cardOfOtherCarla"

/** What a player can answer to them, which no other line has. */
export type OstrandersChoiceId =
  | "heIsTaller"
  | "justLikeYou"
  | "askHerYourself"
  | "heAskedForRoom"
  | "notForMeToSay"
  | "heLookedWell"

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
  "neilComesAgain",
  "carlaComesAgain",
  "neilAsksIfAsleep",
  "carlaSaysYes",
  "neilIsToo",
  "carlaMissesSnoring",
  "neilOnWall",
  "carlaOnWall",
  "neilLeavesNear",
  "carlaLeavesNear",
  "neilLeavesFar",
  "carlaLeavesFar",
  "carlaWantsWedding",
  "carlaDoesAgain",
  "carlaKnewIt",
  "neilAsFriend",
  "carlaAsFriend",
  "neilAsksHowSheSlept",
  "carlaAsksHowHeSlept",
  "carlaBringsNeil",
  "neilIsNew",
  "carlaLeavesNeil",
  "neilIsNotHim",
  "neilPhones",
  "photoOfTwo",
  "cardFromTownHall",
  "cardOfTwoTables",
  "cardOfOtherCarla",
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
  neilComesAgain: { ...NEEDS_ROOM, sentences: [26, 17] },
  carlaComesAgain: { ...NEEDS_ROOM, sentences: [31, 31] },
  neilAsksIfAsleep: plain(15),
  carlaSaysYes: plain(4),
  neilIsToo: plain(11),
  carlaMissesSnoring: plain(23, 20),
  neilOnWall: plain(19),
  carlaOnWall: plain(20),
  neilLeavesNear: plain(22, 38),
  carlaLeavesNear: plain(22, 11),
  neilLeavesFar: plain(20, 17),
  carlaLeavesFar: plain(34, 16),
  carlaWantsWedding: plain(38, 30, 40),
  carlaDoesAgain: { ...plain(11, 25), isShouted: true },
  carlaKnewIt: { ...plain(32, 38), isShouted: true },
  neilAsFriend: { ...NEEDS_ROOM, sentences: [19, 34] },
  carlaAsFriend: { ...NEEDS_ROOM, sentences: [24, 21] },
  neilAsksHowSheSlept: plain(22, 23),
  carlaAsksHowHeSlept: plain(20, 29),
  carlaBringsNeil: { ...NEEDS_ROOM, sentences: [31, 21] },
  neilIsNew: { ...NEEDS_ROOM, sentences: [9, 32] },
  carlaLeavesNeil: plain(35, 16),
  neilIsNotHim: plain(26, 27),
  neilPhones: {
    sentences: [25, 28],
    choices: [
      { id: "heIsTaller", next: "neilHearsTaller" },
      { id: "justLikeYou", next: "neilHearsAlike" },
      { id: "askHerYourself", next: "neilMightAsk" },
    ],
    isByPhone: true,
  },
  neilHearsTaller: { ...plain(19, 17), isByPhone: true },
  neilHearsAlike: { ...plain(13), isByPhone: true },
  neilMightAsk: { ...plain(22, 19), isByPhone: true },
  photoOfTwo: { ...plain(31, 42), isStopped: true },
  cardFromTownHall: { ...plain(21, 26), isStopped: true },
  cardOfTwoTables: { ...plain(23, 29), isStopped: true },
  cardOfOtherCarla: { ...plain(38, 24), isStopped: true },
}
