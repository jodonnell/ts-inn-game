import type { LineId } from "./dialogue"
import { CHILD } from "./mothersBox"
import { OWNER } from "./shoe"

/*
 * Those who ring the desk and come by, and are no guests: see shoe.ts and mothersBox.ts.
 * They are drawn and heard as guests are, but nothing that is done with those is for them.
 */

/** What each says first on the phone. */
const FIRST: Readonly<Record<string, LineId>> = {
  ...{ [OWNER]: "leftShoe", [CHILD]: "leftBox" },
}

export const isOutsider = (id: string): boolean => Object.hasOwn(FIRST, id)

export const firstLineOf = (id: string): LineId | undefined =>
  isOutsider(id) ? FIRST[id] : undefined
