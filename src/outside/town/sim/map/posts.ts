import type { Den } from "@/src/outside/town/sim/place"
import type { FoeKind } from "@/src/outside/combat/sim/yard/state"

/*
 * Where guests who never checked out stand about, in tiles. There are more the further
 * it is from the inn. Nobody is within sight of its door.
 */

export type Post = Readonly<{
  id: string
  kind: FoeKind
  x: number
  y: number
  /** They sit there and look that way, on so many of a hundred nights, and may be fast asleep. */
  sits?: Den["sits"]
}>
