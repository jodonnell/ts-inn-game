import type { NamedId } from "./config"
import type { LineId } from "./dialogue"
import type { Guest } from "./state"

/*
 * Guests with a name and a face of their own. Each is a guest like all others, who comes
 * in on a day that is drawn for them, see `expectNamed` in arrivals.ts, before all others.
 * What they are like is in config/named.ts, and what they say in place of others here.
 */

/** Theirs for a line, by the one that anybody else would say. */
const OWN_LINES: Readonly<Record<NamedId, Partial<Record<LineId, LineId>>>> = {
  percy: {
    ...{ needsRoom: "percyArrives", assigned: "percyGetsKey" },
    settledIn: "percySettlesIn",
    ...{ goodbye: "percyLeaves", goodbyeHappy: "percyLeaves" },
  },
  edgar: {},
  kevin: {
    ...{ needsRoom: "needsRoomForClocks", settledIn: "settledInWithClocks" },
    ...{ goodbye: "leavesOneClock", goodbyeHappy: "leavesOneClock" },
    goodbyeUnhappy: "leavesOneClock",
  },
}

/** What one with a name says in place of a line, if they have their own for it. */
export const ownLineOf = (
  { named }: Pick<Guest, "named">,
  line: LineId,
): LineId | undefined => named && OWN_LINES[named][line]

/** Whether it is Percy Vale, who has a mouse of his own: see trevor.ts. */
export const isPercy = ({ named }: Pick<Guest, "named">): boolean =>
  named === "percy"
