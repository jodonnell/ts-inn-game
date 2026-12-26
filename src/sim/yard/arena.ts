import { TOWN } from "../town/theMap"
import type { Point, Rect } from "../world"
import { RAID_ARENA } from "../raid/street"
import { townOn } from "../town/map/town"
import type { FoeKind, Yard } from "./state"

/*
 * Where one fights, as data: how big it is, what stands in it, and who comes in which order.
 * Another arena, such as one under the cellar, only needs an entry in ARENAS.
 */

const TILE = 3200

export type ThingKind = "well" | "crate" | "crates" | "cart" | "tree" | "trunk"

/** Something to take cover behind. Nobody and nothing gets through it. */
export type Thing = Rect & Readonly<{ kind: ThingKind }>

export type Wave = Readonly<{
  foes: Readonly<Partial<Record<FoeKind, number>>>
  /** So many are there at once at most, */
  atOnce: number
  /** and so many steps lie between two who come in. */
  every: number
}>

export type Arena = Readonly<{
  size: Readonly<{ width: number; height: number }>
  /** All that stops who walks, */
  things: readonly (Rect & Readonly<{ kind?: string }>)[]
  /** and that of it which stops what flies too, if not all does. */
  stops?: readonly Rect[]
  /** What blocks sight: not what is low, and no windows. */
  sight?: readonly Rect[]
  /** Houses that one can go into, with their walls. */
  houses?: readonly Rect[]
  /** Where players stand as it begins, one after another. */
  starts: readonly Point[]
  waves: readonly Wave[]
}>

/** One in which it is said what each thing is, to draw it. */
export type DrawnArena = Omit<Arena, "things"> &
  Readonly<{ things: readonly Thing[] }>

const thing = (
  kind: ThingKind,
  x: number,
  y: number,
  width: number,
  height: number,
): Thing => ({
  ...{ kind, x: x * TILE, y: y * TILE },
  ...{ width: width * TILE, height: height * TILE },
})

export const ARENAS = {
  /** The yard before the inn, whose front is along its north side. */
  front: {
    size: { width: 24 * TILE, height: 24 * TILE },
    things: [
      thing("well", 11, 11, 2, 2),
      thing("cart", 4, 7, 3, 1.5),
      thing("crates", 17, 6, 2, 2),
      thing("crate", 16, 8, 1, 1),
      thing("tree", 6, 16, 1, 1),
      thing("crate", 17, 16, 1, 1),
      thing("crates", 18, 17, 2, 1),
      thing("trunk", 10, 19, 3, 1),
    ],
    starts: [
      { x: 11 * TILE, y: 5 * TILE },
      { x: 13 * TILE, y: 5 * TILE },
    ],
    waves: [
      { foes: { runner: 5 }, atOnce: 3, every: 24 },
      { foes: { runner: 5, spitter: 3 }, atOnce: 5, every: 20 },
      { foes: { runner: 8, spitter: 5 }, atOnce: 7, every: 16 },
      { foes: { runner: 11, spitter: 7 }, atOnce: 9, every: 13 },
      { foes: { runner: 18, spitter: 12 }, atOnce: 14, every: 9 },
      { foes: { last: 1, runner: 8, spitter: 4 }, atOnce: 5, every: 40 },
    ],
  },
} as const satisfies Readonly<Record<string, DrawnArena>>
/** The street of the town, where nobody comes in waves: see town/. */
const STREET: Arena = {
  ...{ size: TOWN.size, things: TOWN.things, starts: TOWN.home.starts },
  waves: [{ foes: {}, atOnce: 0, every: 1 }],
}
/**
 * `stroll` is a walk through the town, and `raid` is where one goes out and sees only what is
 * before one: see town/stroll.ts and raid/.
 */
export type ArenaId = keyof typeof ARENAS | "street" | "stroll" | "raid"
export const ARENA_IDS: Readonly<Record<ArenaId, 0>> = {
  ...{ front: 0, street: 0, stroll: 0, raid: 0 },
}

export const arenaOf = (id: ArenaId, night = 0): Arena => {
  if (id === "stroll") return townOn(night).arena
  if (id === "raid") return RAID_ARENA
  return id === "street" ? STREET : ARENAS[id]
}
/** That in which a fight goes on. */
export const arenaIn = ({ arena, stroll }: Pick<Yard, "arena" | "stroll">) =>
  arenaOf(arena, stroll?.night)
