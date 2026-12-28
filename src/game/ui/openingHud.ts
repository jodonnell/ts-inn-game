import type { WholeState } from "@/src/game/sim/state"

/* What is to be shown over the opening, worked out from the state: see opening.ts in sim. */

export type OpeningHud = Readonly<{
  /** They wake up, and see through their eyes as these open. */
  areEyesOpening: boolean
  /** How it is skipped, or that the other one still has to ask for it, or has done so. */
  skip: "how" | "waits" | "friendAsks"
}>

export const openingHudOf = (
  { town }: WholeState,
  playerId: string,
): OpeningHud | null => {
  if (!town?.opening) return null
  const { at, skips } = town.opening
  const isAsked = skips.includes(playerId)
  return {
    areEyesOpening: at === "wakes",
    skip: isAsked ? "waits" : skips.length > 0 ? "friendAsks" : "how",
  }
}
