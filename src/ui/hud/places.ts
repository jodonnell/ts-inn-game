import { SALLY } from "@/src/sim/housework"
import type { GameState } from "@/src/sim/state"
import { VISITOR } from "@/src/sim/visitor"
import type { Place, Rect } from "@/src/sim/world"

/** Someone in the inn. */
export type Person = Readonly<{
  kind: "player" | "guest" | "maid"
  id: string
}>

export const SALLY_THERE = { kind: "maid", id: SALLY } as const
/** Who has reserved a room: see visitor.ts. */
export const VISITOR_THERE = { kind: "visitor", id: VISITOR } as const

/** Where someone is, or nowhere if they aren't in the game or at the inn. */
export const placeOf = (
  { players, guests, maid }: GameState,
  { kind, id }: Person,
): Place | undefined =>
  kind === "maid"
    ? maid.here?.place
    : (kind === "player" ? players : guests).find((each) => each.id === id)
        ?.place

export const areaOf = ({ x, y, width, height }: Rect): Rect => ({
  x,
  y,
  width,
  height,
})
