import type { LineId } from "./dialogue"

/*
 * What somebody has for a room. In most games all pay for their nights as they check out, and
 * say nothing of it. Where money isn't worth all that much they say what they offer as they ask,
 * and what comes of that is up to who has them offer it.
 */

type Says = Readonly<{
  /** As they ask for a room, */
  asks: LineId
  /** and as they get the key of one. */
  gives: LineId
}>

const SAYS = {
  money: { asks: "offersMoney", gives: "assigned" },
  food: { asks: "offersFood", gives: "givesFood" },
  water: { asks: "offersWater", gives: "givesWater" },
  work: { asks: "offersWork", gives: "givesWork" },
  tip: { asks: "offersTip", gives: "givesTip" },
} as const satisfies Record<string, Says>

/** What they may say at the desk. */
export type OfferId = keyof typeof SAYS
export const OFFERED = Object.keys(SAYS) as readonly OfferId[]

/** What they have for it, or that it was `given` before they ever came to the desk. */
export type PaidWith = OfferId | "given"

type Offering = Readonly<{ offers?: PaidWith }>

/** Whether their nights cost them nothing in money. */
export const paysInKind = ({ offers }: Offering): boolean =>
  offers !== undefined && offers !== "money"

const ASKS: readonly LineId[] = [
  ...(["needsRoom", "needsRoomAgain"] as const),
  ...(["needsRoomImpatient", "needsRoomAngry"] as const),
]

/** What they say in place of a line, for one to know what they offer whenever they ask. */
export const saidInKind = (
  { offers }: Offering,
  line: LineId,
  bill: number,
): LineId | undefined => {
  if (offers === undefined) return undefined
  if (offers !== "given") {
    if (ASKS.includes(line)) return SAYS[offers].asks
    if (line === "assigned") return SAYS[offers].gives
  }
  if (bill > 0) return undefined
  return line === "checksOut" || line === "checksOutAgain"
    ? "checksOutEven"
    : undefined
}
