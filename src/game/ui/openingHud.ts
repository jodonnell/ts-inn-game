import type { WholeState } from "@/src/game/sim/state"

/* What is to be shown over the opening, worked out from the state: see opening.ts in sim. */

export type OpeningHud = Readonly<{
  /** How it is skipped, or that the other one still has to ask for it, or has done so. */
  skip: "how" | "waits" | "friendAsks"
}>

export const openingHudOf = (
  { town }: WholeState,
  playerId: string,
): OpeningHud | null => {
  if (!town?.opening) return null
  const { skips } = town.opening
  const isAsked = skips.includes(playerId)
  return {
    skip: isAsked ? "waits" : skips.length > 0 ? "friendAsks" : "how",
  }
}
