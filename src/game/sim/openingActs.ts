import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { generatorIn } from "@/src/sim/power"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { OPENING, TOWN_CONFIG } from "./config"
import { doorsTo } from "./theWay"
import type { Opening, OpeningThing, WholeState } from "./state"

/* What there is to be done in the opening, where, and what E does for it: see opening.ts. */

/** What lies in the lean-to, for the first trip out. */
export const THINGS: readonly OpeningThing[] = ["siphon", "pistol", "can"]

/** Where they lie, from the back left corner of the generator, in tiles. */
// A hose on the wall, a pistol on the shelf, and a can on the floor
const LIES: Readonly<
  Record<OpeningThing, Readonly<Record<"dx" | "dy", number>>>
> = {
  pistol: { dx: 0.3, dy: -1.7 },
  siphon: { dx: 0.3, dy: -0.65 },
  can: { dx: 2.3, dy: 0.9 },
}

export type Lying = Readonly<{ what: OpeningThing; place: Place }>

/** Those that nobody has taken yet, with where they lie. */
export const thingsIn = (
  world: World,
  { town }: Pick<WholeState, "town">,
): readonly Lying[] => {
  const generator = generatorIn(world)
  const { took } = town?.opening ?? {}
  if (!generator || !took) return []
  const { x, y } = generator.area
  const { unitsPerTile } = TOWN_CONFIG
  return THINGS.filter((what) => !took.includes(what)).map((what) => ({
    what,
    place: {
      x: Math.round(x + LIES[what].dx * unitsPerTile),
      y: Math.round(y + LIES[what].dy * unitsPerTile),
    },
  }))
}

/** What E does in the opening, but for opening doors. */
export type OpeningAct = Readonly<{ kind: "take"; what: OpeningThing }>

export const openingActOf = (
  world: World,
  state: Pick<WholeState, "town">,
  { place }: Readonly<{ place: Place }>,
): OpeningAct | null => {
  if (state.town?.opening?.at !== "seeks") return null
  const room = roomAt(world, place)
  const [nearest] = thingsIn(world, state)
    .filter(
      (each) =>
        farBetween(each.place, place) <=
          OPENING.reach * TOWN_CONFIG.unitsPerTile &&
        roomAt(world, each.place) === room,
    )
    .toSorted(
      (one, other) =>
        farBetween(one.place, place) - farBetween(other.place, place),
    )
  return nearest ? { kind: "take", what: nearest.what } : null
}

/** What they are to find now, and the room it is in, or null if there is nothing. */
export const aimOf = (
  world: World,
  { at, took }: Opening,
): Readonly<{ is: "things" | "street"; room: string }> | null => {
  if (at !== "seeks") return null
  const generator = generatorIn(world)
  if (generator && took.length < THINGS.length)
    return { is: "things", room: generator.room }
  return world.wayOut
    ? { is: "street", room: roomAt(world, world.wayOut) }
    : null
}

/**
 * How near they have come to it by now, and when that was: whichever of them is nearer, by the
 * doors that are still in between.
 */
export const nearestOf = (
  world: World,
  { players }: Pick<WholeState, "players">,
  was: Opening,
  opening: Opening,
  now: number,
): Opening["nearest"] => {
  const aim = aimOf(world, opening)
  if (!aim) return undefined
  const doors = Math.min(
    ...players.map(
      ({ place }) =>
        doorsTo(world, roomAt(world, place), aim.room)?.length ?? Infinity,
    ),
  )
  const isSame = was.at === opening.at && was.took === opening.took
  if (isSame && was.nearest && was.nearest.doors <= doors) return was.nearest
  return Number.isFinite(doors) ? { doors, since: now } : undefined
}
