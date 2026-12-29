import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { LootId, RescuedId } from "../place"
import type { Ground } from "./ground"
import type { Bar, House, Piece, Place, TownThing } from "./kinds"
import type { Post } from "./posts"

/** All that one town is made of, in tiles: `town.ts` makes from it what the rules go by. */
export type Plan = Readonly<{
  /** It is missing for the one that is played. */
  id?: MapId
  size: Readonly<{ width: number; depth: number }>
  ground: readonly Ground[]
  houses: readonly House[]
  /** What is as solid as a house, and drawn by its own code. */
  solids: readonly Piece[]
  /** Nobody gets over it, but one sees and shoots there. */
  water: readonly Piece[]
  /** All that stands about, outside and in. */
  things: readonly TownThing[]
  /** The first that fits counts. */
  places: readonly Place[]
  posts: readonly Post[]
  /** What is shut on some nights only. */
  bars: readonly Bar[]
  /** Rooms with something really good in them, and one way in only. */
  vaults: readonly Readonly<{ room: Piece; door: Piece }>[]
  /** What is there until somebody has brought it home, by the id of what it is in. */
  always: Readonly<Record<string, LootId>>
  /** The same of what is there only once somebody at the inn needs it. */
  whenNeeded: Readonly<Record<string, LootId>>
  /** Where each is shut in whom one can bring home. */
  people: Readonly<Record<RescuedId, Readonly<{ x: number; y: number }>>>
  /** Where the inn by the lake has its north-west corner: see lakeside.ts. */
  lakeside: Readonly<{ x: number; y: number }>
  /**
   * Its places aren't where they are here: each is moved to a slot of its own, and what is
   * from `from` on, in the east, lies between them. See twisted.ts.
   */
  twists?: Readonly<{ blocks: readonly Piece[]; from: number }>
  /** People live there, and have long gone through all that is in it. */
  livedIn?: Piece
  /** Whoever is in here is through the inn's door, */
  door: Piece
  /** and here they begin. */
  starts: readonly Readonly<{ x: number; y: number }>[]
}>
