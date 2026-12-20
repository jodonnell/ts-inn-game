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

/** Something a player can answer. */
export type ChoiceId =
  "offerRoom1" | "offerMaster" | "letThemChoose" | "noRoomTonight"

export type Line = Readonly<{
  /**
   * The answers to pick from, in the order to show them, and the line each
   * leads to. A line without any ends the conversation when the player goes on.
   */
  choices: readonly Readonly<{ id: ChoiceId; next: LineId }>[]
  /** What happens when the conversation ends on this line. */
  outcome?: "turnAway" | "letChoose"
}>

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
  choosesMaster: { choices: [], outcome: "letChoose" },
  turnedAway: { choices: [], outcome: "turnAway" },
  assigned: { choices: [] },
  reassigned: { choices: [] },
  complaint: { choices: [] },
}
