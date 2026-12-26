import type { LineId } from "./dialogue"
import { CHILD } from "./mothersBox"
import { CALLS, callersLine, WAITS } from "./otherLobby"
import { OWNER } from "./shoe"
import type { GameState } from "./state"

/*
 * Those who ring the desk or come by, and are no guests: see shoe.ts, mothersBox.ts and otherLobby.ts.
 * They are drawn and heard as guests are, but nothing that is done with those is for them.
 */

const OUTSIDERS: readonly string[] = [OWNER, CHILD, CALLS, WAITS]

export const isOutsider = (id: string): boolean => OUTSIDERS.includes(id)

/** What whoever of them rings says first on the phone. */
export const firstLineOf = (
  id: string,
  { otherLobby }: Pick<GameState, "otherLobby">,
): LineId | undefined => {
  if (id === OWNER) return "leftShoe"
  if (id === CHILD) return "leftBox"
  return id === CALLS && otherLobby ? callersLine(otherLobby) : undefined
}
