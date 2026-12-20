/*
 * What can be said, and what comes of it, without the words: src/ui/words.ts
 * has those for each language.
 */

/** Something a guest says. */
export type LineId =
  | "needsRoom"
  | "willWait"
  | "willWaitLonger"
  | "choosesMaster"
  | "turnedAway"
  | "assigned"
  | "reassigned"
  | "complaint"
  | "willWaitUntilReady"
  | "willLookAgain"
  | "isBetter"
  | "settledIn"

/** Something a player can answer. */
export type ChoiceId =
  | "offerRoom1"
  | "offerMaster"
  | "letThemChoose"
  | "noRoomTonight"
  | "getItReady"
  | "roomIsReady"
  | "offerOther"
  /** It closes the report, and is no answer to anybody: see report.ts. */
  | "playOn"

/** What must be so for an answer to be there: see `isSo` in talking.ts. */
export type Condition = "isReady" | "isNotReady" | "hasOther"

export type Line = Readonly<{
  /**
   * The answers to pick from, in the order to show them, and the line each
   * leads to. A line without any ends the conversation when the player goes on.
   * Those with a condition are only there while it is so.
   */
  choices: readonly Readonly<{
    id: ChoiceId
    next: LineId
    when?: Condition
  }>[]
  /** What happens when the conversation ends on this line. */
  outcome?: "turnAway" | "letChoose" | "sendBack"
  /** The room they choose by saying it, by the name of its map. */
  chooses?: string
}>

/** The guest room that is called so, by the name of its map. */
export const MASTER_BEDROOM = "room-2"

export const DIALOGUE: Readonly<Record<LineId, Line>> = {
  needsRoom: {
    choices: [
      { id: "offerRoom1", next: "willWait" },
      { id: "offerMaster", next: "willWaitLonger" },
      { id: "letThemChoose", next: "choosesMaster" },
      { id: "noRoomTonight", next: "turnedAway" },
    ],
  },
  willWait: { choices: [] },
  willWaitLonger: { choices: [] },
  choosesMaster: { choices: [], outcome: "letChoose", chooses: MASTER_BEDROOM },
  turnedAway: { choices: [], outcome: "turnAway" },
  assigned: { choices: [] },
  reassigned: { choices: [] },
  complaint: {
    choices: [
      { id: "roomIsReady", next: "willLookAgain", when: "isReady" },
      { id: "getItReady", next: "willWaitUntilReady", when: "isNotReady" },
      { id: "offerOther", next: "willWait", when: "hasOther" },
    ],
  },
  willWaitUntilReady: { choices: [] },
  willLookAgain: { choices: [], outcome: "sendBack" },
  isBetter: { choices: [] },
  settledIn: { choices: [] },
}
