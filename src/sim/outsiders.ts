import type { LineId } from "./dialogue"
import { BOB, JANE } from "./bob"
import { CHILD } from "./mothersBox"
import { OWNER } from "./shoe"
import { isStoryCaller, openingOf } from "./stories/callers"

/*
 * Those who ring the desk or come by, and are no guests: see shoe.ts, mothersBox.ts,
 * bob.ts and stories/callers.ts.
 * They are drawn and heard as guests are, but nothing that is done with those is for them.
 */

const OUTSIDERS: readonly string[] = [OWNER, CHILD, BOB, JANE]

export const isOutsider = (id: string): boolean =>
  OUTSIDERS.includes(id) || isStoryCaller(id)

/** What whoever of them rings says first on the phone. */
export const firstLineOf = (id: string): LineId | undefined => {
  if (id === OWNER) return "leftShoe"
  if (id === CHILD) return "leftBox"
  if (id === JANE) return "lostBob"
  return isStoryCaller(id) ? openingOf(id) : undefined
}
