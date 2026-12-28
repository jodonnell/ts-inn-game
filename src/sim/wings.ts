import { dayOf, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { untouchedDoors } from "./doors"
import { isProject, projectsOf } from "./projects"
import { withFilth } from "./reopening"
import { innWith } from "./rooms"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * The wings that the inn grows by. One is bought in the shop, takes days to build, and is
 * open from the beginning of a day on, for good. Until then none of it is in the world of the
 * inn, so no rule has to ask whether a wing is open. As it opens, the inn goes on in a world
 * that has it too, and all that a state says of each room is added for its rooms.
 *
 * In an inn with a town around it nobody sells one. It is won back by hand, see projects.ts,
 * and is there as soon as its way in is clear, with all of its rooms still boarded up.
 *
 * So the world goes by the state: whoever has a state asks here for its world. What makes a
 * wing is in rooms.ts, and another is one more entry there.
 */

type Wings = Pick<GameState, "wings">

/** The world of a state, which can be any data: that is checked elsewhere. */
export const worldOf = (
  world: World,
  state: Readonly<{ wings?: unknown }> | null | undefined,
): World => {
  const wings = Object.entries(world.wings ?? {})
  const said = (state?.wings ?? {}) as Partial<NonNullable<Wings["wings"]>>
  const open = wings.filter(
    ([name]) => Object.hasOwn(said, name) && said[name]?.isOpen,
  )
  return open.every(([, { hallway }]) => Object.hasOwn(world.rooms, hallway))
    ? world
    : innWith(open.map(([name]) => name))
}

/**
 * The inn as it is, and as it is after that with each further wing that it can have: they are
 * built one after the other.
 */
export const growthOf = (world: World): readonly World[] => {
  const wings = Object.entries(world.wings ?? {})
  const isBuilt = ({ hallway }: Readonly<{ hallway: string }>) =>
    Object.hasOwn(world.rooms, hallway)
  const built = wings.filter(([, wing]) => isBuilt(wing))
  const later = wings.filter(([, wing]) => !isBuilt(wing))
  return [
    world,
    ...later.map((_, i) =>
      innWith([...built, ...later.slice(0, i + 1)].map(([name]) => name)),
    ),
  ]
}

/**
 * The inn that a state's will be once the next wing opens that has been bought, or whose way in
 * is being cleared, if there is any.
 */
export const comingInn = (
  world: World,
  state: Wings & Pick<GameState, "projects">,
): World | undefined => {
  const { wings } = state
  const cleared = projectsOf(state).find(
    ([id, { stage, paid }]) =>
      stage === 0 && paid && Object.hasOwn(world.wings ?? {}, id),
  )
  if (cleared) return innWith([...Object.keys(wings ?? {}), cleared[0]])
  const bought = Object.entries(wings ?? {}).filter(
    ([name]) => world.wings && Object.hasOwn(world.wings, name),
  )
  const next = Math.min(
    ...bought.flatMap(([, { isOpen, opensOn }]) => (isOpen ? [] : [opensOn])),
  )
  if (next === Infinity) return undefined
  return innWith(
    bought
      .filter(([, { isOpen, opensOn }]) => isOpen || opensOn === next)
      .map(([name]) => name),
  )
}

/** The two states of a picture, or the later one twice if a wing has opened between them. */
export const inOneWorld = <
  T extends Readonly<Record<"previous" | "current", GameState>>,
>(
  inn: World,
  frame: T,
): Readonly<{ world: World; frame: T }> => {
  const { previous, current } = frame
  const world = worldOf(inn, current)
  return worldOf(inn, previous) === world
    ? { world, frame }
    : { world, frame: { ...frame, previous: current } }
}

/** What a state says of rooms that nobody has been in yet: all is done, and nothing about. */
const newRooms = (world: World, isNew: (room: string) => boolean) => {
  const rooms = Object.entries(world.rooms).filter(([name]) => isNew(name))
  const maps = rooms.map(([, map]) => map)
  return {
    fixtures: Object.fromEntries(
      maps.flatMap(({ fixtures }) =>
        fixtures.map(({ id }) => [id, { done: true, work: 0 }]),
      ),
    ),
    litter: Object.fromEntries(
      maps.flatMap(({ litter }) =>
        litter.map(({ id }) => [id, { kind: "putAway" as const }]),
      ),
    ),
    bins: Object.fromEntries(
      rooms.flatMap(([name, { bin }]) => (bin ? [[name, 0]] : [])),
    ),
    keys: Object.fromEntries(
      Object.keys(world.guestRooms).flatMap((room) =>
        isNew(room) ? [[room, "rack" as const]] : [],
      ),
    ),
  }
}

/**
 * The state with a wing open: its rooms are filthy, but for those that are boarded up. All are
 * in one that is built by hand.
 */
const opened = (
  world: World,
  state: GameState,
  name: string,
  config: Config,
): GameState => {
  const { guestRooms, ...plan } = world.wings![name]
  const boardedUp = isProject(state, name) ? guestRooms : plan.boardedUp
  const wings = {
    ...state.wings,
    [name]: { ...state.wings![name], isOpen: true as const },
  }
  const next = worldOf(world, { wings })
  const added = newRooms(next, (room) => !Object.hasOwn(world.rooms, room))
  const grown: GameState = {
    ...state,
    wings,
    fixtures: { ...state.fixtures, ...added.fixtures },
    litter: { ...state.litter, ...added.litter },
    bins: { ...state.bins, ...added.bins },
    keys: { ...state.keys, ...added.keys },
    // Also the door to it, in a room that there was
    doors: { ...untouchedDoors(next), ...state.doors },
    closedRooms: [...state.closedRooms, ...boardedUp],
  }
  return guestRooms
    .filter((room) => !boardedUp.includes(room))
    .reduce(
      (now, room) => withFilth(next, now, room, config.repair, config),
      grown,
    )
}

/** A state and its world with each wing open that is to be by this day. */
const grownBy = (
  world: World,
  state: GameState,
  today: number,
  config: Config,
): Readonly<{ world: World; state: GameState }> => {
  const due = Object.entries(state.wings ?? {}).filter(
    ([, { opensOn, isOpen }]) => !isOpen && today >= opensOn,
  )
  return due.reduce(
    (now, [name]) => {
      const next = opened(now.world, now.state, name, config)
      return { world: worldOf(now.world, next), state: next }
    },
    { world: worldOf(world, state), state },
  )
}

/** A state and its world as a step begins, with each wing open whose day it is after that. */
export const grow = (world: World, state: GameState, config: Config) =>
  grownBy(world, state, dayOf(timeAfter(state, config), config), config)

/** A state as a step ends, with the wing open whose way in was cleared in it. */
export const withWingsBuilt = (
  world: World,
  state: GameState,
  config: Config,
): GameState =>
  state.wings && state.projects
    ? grownBy(world, state, dayOf(timeOf(state, config), config), config).state
    : state
