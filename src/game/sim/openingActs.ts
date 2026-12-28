import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { generatorIn } from "@/src/sim/power"
import { flipSignTapOf } from "@/src/sim/vacancy"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"
import { OPENING, TOWN_CONFIG } from "./config"
import { isAtGenerator } from "./generator"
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
  // Past the generator, as the scrubber stands on its other side
  siphon: { dx: 0.3, dy: 2.2 },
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
export type OpeningAct =
  | Readonly<{ kind: "take"; what: OpeningThing }>
  | Readonly<{ kind: "pour" }>
  | Readonly<{ kind: "sign" }>

const thingAt = (
  world: World,
  state: Pick<WholeState, "town">,
  place: Place,
): OpeningThing | undefined => {
  const room = roomAt(world, place)
  const farTo = (thing: Lying) => farBetween(thing.place, place)
  return thingsIn(world, state)
    .filter(
      (each) =>
        farTo(each) <= OPENING.reach * TOWN_CONFIG.unitsPerTile &&
        roomAt(world, each.place) === room,
    )
    .toSorted((one, other) => farTo(one) - farTo(other))[0]?.what
}

export const openingActOf = (
  world: World,
  state: Pick<WholeState, "town" | "noVacancy">,
  { place }: Readonly<{ place: Place }>,
): OpeningAct | null => {
  switch (state.town?.opening?.at) {
    case "seeks": {
      const what = thingAt(world, state, place)
      return what ? { kind: "take", what } : null
    }
    case "pours":
      return isAtGenerator(world, place, TOWN_CONFIG) ? { kind: "pour" } : null
    case "lights":
      return flipSignTapOf(world, state, place, TOWN_CONFIG)?.lights
        ? { kind: "sign" }
        : null
    default:
      return null
  }
}

/** The room with the switch of the sign. */
const roomOfSwitch = (world: World): string | null =>
  world.vacancy ? roomAt(world, middleOf(world.vacancy.switch)) : null

/** What they are to get to now, and the room it is in, or null if there is nothing. */
export const aimOf = (
  world: World,
  { at, took }: Opening,
): Readonly<{
  is: "things" | "street" | "generator" | "sign"
  room: string
}> | null => {
  const generator = generatorIn(world)?.room
  const street = world.wayOut && roomAt(world, world.wayOut)
  if (at === "seeks" && took.length < THINGS.length)
    return generator ? { is: "things", room: generator } : null
  if (at === "seeks") return street ? { is: "street", room: street } : null
  if (at === "pours")
    return generator ? { is: "generator", room: generator } : null
  const button = at === "lights" ? roomOfSwitch(world) : null
  return button ? { is: "sign", room: button } : null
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
