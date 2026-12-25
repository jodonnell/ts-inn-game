import type { NameId } from "./config"
import type { LineId } from "./dialogue"
import type { Guest } from "./state"

/*
 * Guests with a name, whom players are to know apart from all others. They are guests like
 * those, with the same rules: what they are like is in `CONFIG.named`, and what they say
 * in place of what anybody would is here. Another one is an entry in both.
 */

type Own = Partial<Record<LineId, LineId>>

/** What each says instead. */
const SAYS: Readonly<Record<NameId, Own>> = {
  neil: {
    // Also if they are angry by then, as nobody has heard yet who they are.
    ...{ needsRoom: "neilArrives", needsRoomAngry: "neilArrives" },
    ...{ goodbyeHappy: "neilLeaves", goodbye: "neilLeaves" },
  },
  carla: {
    ...{ needsRoom: "carlaArrives", needsRoomAngry: "carlaArrives" },
    ...{ goodbyeHappy: "carlaLeaves", goodbye: "carlaLeaves" },
  },
}

/** What they do once they have quarreled through a wall all night: see ostranders.ts. */
const CROSS: Readonly<Record<NameId, LineId>> = {
  ...{ neil: "neilLeavesCross", carla: "carlaLeavesCross" },
}
const isGoodbye = (line: LineId) =>
  line === "goodbyeHappy" || line === "goodbye" || line === "goodbyeUnhappy"

/** What somebody with a name says in place of a line, if they have one of their own. */
export const ownLineOf = (
  { name, quarreled }: Guest,
  line: LineId,
): LineId | undefined => {
  if (!name) return undefined
  return quarreled && isGoodbye(line) ? CROSS[name] : SAYS[name][line]
}

/** What they say in passing in the morning, by how the night was. */
const REMARKS: Readonly<Record<NameId, Record<"cross" | "pleased", LineId>>> = {
  neil: { cross: "neilComplains", pleased: "neilIsPleased" },
  carla: { cross: "carlaComplains", pleased: "carlaIsPleased" },
}
export const OWN_REMARKS: readonly LineId[] = Object.values(REMARKS).flatMap(
  ({ cross, pleased }) => [cross, pleased],
)

/** That, if they have had such a night. */
export const ownRemarkOf = ({
  name,
  quarreled,
  keptApart,
}: Guest): LineId | undefined => {
  if (!name || (!quarreled && !keptApart)) return undefined
  return REMARKS[name][quarreled ? "cross" : "pleased"]
}
