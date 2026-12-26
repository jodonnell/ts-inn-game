import type { Answered, Line } from "./dialogue"

/*
 * What lines of one kind have in common, for dialogue.ts and the lines of stories.
 */

/** A line with nothing to answer, by how long its sentences are. */
export const plain = (...sentences: readonly number[]): Line => ({
  sentences,
  choices: [],
})

/** What can be said to who wants a room. */
export const NEEDS_ROOM: Answered = {
  choices: [
    { id: "cleanFirst", next: "coldAndTired", when: "mustStay" },
    { id: "giveBooked", next: "willWait", when: "hasBooked" },
    { id: "offerRoom5", next: "willWait", when: "room5IsFree" },
    { id: "offerRoom", next: "willWait", when: "hasRoom" },
    { id: "offerMaster", next: "willWaitLonger", when: "masterIsFree" },
    { id: "letThemChoose", next: "choosesMaster", when: "masterIsFree" },
    { id: "noRoomTonight", next: "turnedAway", when: "mayLeave" },
  ],
}
