import type { LineId } from "./dialogue"
import { BOB, JANE } from "./bob"
import { CHILD } from "./mothersBox"
import { CALLS, callersLine, WAITS } from "./otherLobby"
import { OWNER } from "./shoe"
import type { GameState } from "./state"
import { isStoryCaller, openingOf } from "./stories/callers"

/*
 * Those who ring the desk or come by, and are no guests: see shoe.ts, mothersBox.ts,
 * otherLobby.ts, bob.ts and stories/callers.ts.
 * They are drawn and heard as guests are, but nothing that is done with those is for them.
 */

const OUTSIDERS: readonly string[] = [OWNER, CHILD, CALLS, WAITS, BOB, JANE]

export const isOutsider = (id: string): boolean =>
  OUTSIDERS.includes(id) || isStoryCaller(id)

/** What whoever of them rings says first on the phone. */
export const firstLineOf = (
  id: string,
  { otherLobby }: Pick<GameState, "otherLobby">,
): LineId | undefined => {
  if (id === OWNER) return "leftShoe"
  if (id === CHILD) return "leftBox"
  if (id === JANE) return "lostBob"
  if (isStoryCaller(id)) return openingOf(id)
  return id === CALLS && otherLobby ? callersLine(otherLobby) : undefined
}
