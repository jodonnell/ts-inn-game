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

/** What a player can answer to them, which no other line has. */
export type StaffChoiceId =
  "joanCanStay" | "itIsACobweb" | "leaveThatOne" | "sweepIt"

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
}
