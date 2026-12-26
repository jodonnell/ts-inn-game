import type { NamedId } from "./config"
import type { LineId } from "./dialogue"
import { STORY_OWN_LINES } from "./stories/ownLines"
import type { Guest } from "./state"

/*
 * Guests with a name and a face of their own. Each is a guest like all others, who comes
 * in on a day that is drawn for them, see `expectNamed` in arrivals.ts, before all others.
 * What they are like is in config/named.ts, and what they say in place of others here.
 */

type Own = Partial<Record<LineId, LineId>>

/** Theirs for a line, by the one that anybody else would say. */
const OWN_LINES: Readonly<Record<NamedId, Own>> = {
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
  neil: {
    // Also if they are angry by then, as nobody has heard yet who they are.
    ...{ needsRoom: "neilArrives", needsRoomAngry: "neilArrives" },
    ...{ goodbyeHappy: "neilLeaves", goodbye: "neilLeaves" },
  },
  carla: {
    ...{ needsRoom: "carlaArrives", needsRoomAngry: "carlaArrives" },
    ...{ goodbyeHappy: "carlaLeaves", goodbye: "carlaLeaves" },
  },
  ...STORY_OWN_LINES,
}

/** What they say once they have quarreled through a wall all night: see ostranders.ts. */
const CROSS: Partial<Readonly<Record<NamedId, LineId>>> = {
  neil: "neilLeavesCross",
  carla: "carlaLeavesCross",
  neilAgain: "neilLeavesCross",
  carlaAgain: "carlaLeavesCross",
}
const isGoodbye = (line: LineId) =>
  line === "goodbyeHappy" || line === "goodbye" || line === "goodbyeUnhappy"

/** What one with a name says in place of a line, if they have their own for it. */
export const ownLineOf = (
  { named, quarreled }: Pick<Guest, "named" | "quarreled">,
  line: LineId,
): LineId | undefined => {
  if (!named) return undefined
  return quarreled && isGoodbye(line) ? CROSS[named] : OWN_LINES[named][line]
}

/** What they say in passing in the morning, by how the night was. */
const REMARKS: Partial<
  Readonly<Record<NamedId, Record<"cross" | "pleased", LineId>>>
> = {
  neil: { cross: "neilComplains", pleased: "neilIsPleased" },
  carla: { cross: "carlaComplains", pleased: "carlaIsPleased" },
}
export const OWN_REMARKS: readonly LineId[] = Object.values(REMARKS).flatMap(
  ({ cross, pleased }) => [cross, pleased],
)

/** That, if they have had such a night. */
export const ownRemarkOf = ({
  named,
  quarreled,
  keptApart,
}: Guest): LineId | undefined => {
  if (!named || (!quarreled && !keptApart)) return undefined
  return REMARKS[named]?.[quarreled ? "cross" : "pleased"]
}

/** Whether it is Percy Vale, who has a mouse of his own: see trevor.ts. */
export const isPercy = ({ named }: Pick<Guest, "named">): boolean =>
  named === "percy"
