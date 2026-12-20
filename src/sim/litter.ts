import type { GameState } from "./state"
import type { Litter, World } from "./world"

/** What a tap at something on the floor does. */
export type PickUpTap = Readonly<{ kind: "pickUp"; id: string }>

/** What still lies on the floor of a room. */
export const litterIn = (
  { maps }: World,
  { litter }: Pick<GameState, "litter">,
  map: string,
): Litter[] => maps[map].litter.filter(({ id }) => litter[id])

/** The litter after a tap at something. Two can tap at the same thing at once. */
export const pickUp = (
  litter: GameState["litter"],
  { id }: PickUpTap,
): GameState["litter"] => ({ ...litter, [id]: false })
