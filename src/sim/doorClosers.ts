import type { Config } from "./config"
import { doorOf, isInDoorway } from "./doors"
import { doorsForThem } from "./morningAfter"
import { isNear } from "./reach"
import { shared } from "./shared"
import { staffIn } from "./staff"
import type { GameState } from "./state"
import type { InnDoor, World } from "./world"

/*
 * Once the inn has bought closers, every door that stands open shuts itself a while after
 * the last player has gone from it, and softly, so that nobody wakes. That is before a
 * guest would mind that theirs was left open: see leftOpen.ts.
 */

type Around = Pick<
  GameState,
  | "step"
  | "players"
  | "guests"
  | "maid"
  | "handyman"
  | "cleaners"
  | "chef"
  | "valuer"
  | "inspector"
  | "walker"
  | "bus"
>

/** Each door as it is seen from either side, by its id, looked up once for the same rooms. */
const sides = new WeakMap<World["rooms"], Map<string, InnDoor[]>>()
const sidesIn = ({ rooms }: World, door: string): readonly InnDoor[] => {
  let known = sides.get(rooms)
  if (!known) {
    known = new Map()
    for (const each of Object.values(rooms).flatMap(({ doors }) => doors))
      known.set(each.id, [...(known.get(each.id) ?? []), each])
    sides.set(rooms, known)
  }
  return known.get(door) ?? []
}

/** Whether a player could shut it by hand, or somebody is in it or about to be. */
const isSomebodyBy = (
  world: World,
  around: Around,
  door: string,
  config: Config,
): boolean => {
  const { players, guests, valuer, inspector } = around
  const riders = around.bus?.riders ?? []
  const both = sidesIn(world, door)
  const rooms = both.map(({ to }) => to.room)
  const walkers = [
    ...[...guests, ...riders, ...staffIn(around)],
    ...[valuer?.here, inspector],
  ]
  return (
    walkers.some(
      (each) =>
        each?.through &&
        rooms.includes(each.through.from) &&
        rooms.includes(each.through.to),
    ) ||
    both.some(
      (side) =>
        players.some(
          ({ away, place }) => !away && isNear(place, side, config.closeReach),
        ) || isInDoorway(side, around, config),
    )
  )
}

/** The doors after a step, some of which have shut themselves. */
export const stepDoorClosers = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "doors" | "ajar"> => {
  const { doors, step, innOwns, ajar = {} } = state
  if (!innOwns.includes("doorClosers")) return { doors }
  const { shutsAfter } = config.innShop.doorClosers
  // The children of the first morning after go through doors that nobody else sees them at.
  const forThem = doorsForThem(world, state, config)
  // Who has a dog with them wants theirs open for him: see dog.ts.
  const owner = state.guests.find(({ id }) => id === state.dog?.owner)
  const forDog = owner?.room ? doorOf(world, owner.room)?.id : undefined
  const left = Object.keys(doors).filter(
    (id) =>
      doors[id] &&
      id !== forDog &&
      !forThem.includes(id) &&
      !sidesIn(world, id).some(({ isArch }) => isArch) &&
      !isSomebodyBy(world, state, id, config),
  )
  const isDue = (id: string) => step - (ajar[id] ?? step) >= shutsAfter
  return {
    doors: shared(doors, {
      ...doors,
      ...Object.fromEntries(left.filter(isDue).map((id) => [id, false])),
    }),
    ajar: shared(
      ajar,
      Object.fromEntries(
        left.filter((id) => !isDue(id)).map((id) => [id, ajar[id] ?? step]),
      ),
    ),
  }
}

/** The state without those that are to shut themselves, but that somebody has shut since. */
export const withoutShut = (state: GameState): GameState => {
  const { ajar, doors } = state
  if (!ajar || Object.keys(ajar).every((id) => doors[id])) return state
  const left = Object.entries(ajar).filter(([id]) => doors[id])
  return { ...state, ajar: Object.fromEntries(left) }
}
