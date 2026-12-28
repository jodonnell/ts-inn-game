import type { Config } from "@/src/sim/config"
import { doorTowards } from "@/src/sim/doors"
import { isFreeIn, isReadyToGive } from "@/src/sim/freeRooms"
import { spotFor } from "@/src/sim/housework"
import { canAct } from "@/src/sim/interaction"
import { keysCarriedBy } from "@/src/sim/keys"
import { allCarriedBy, litterIn } from "@/src/sim/litter"
import { isRailBare } from "@/src/sim/towels"
import { whereItGoes, type WhereTo } from "@/src/sim/whereTo"
import {
  middleOf,
  roomAt,
  suiteOf,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
import type { WholeState } from "./state"

/*
 * The rooms of the wing are the first that those who live here are offered, and are less work than
 * others: one is given to them as it was found, and whoever has it puts it in order by themselves, with what
 * they have. They do so by day, one thing after another, once they aren't needed at work elsewhere. A guest is only given one that is made up,
 * as any other room.
 */

/** How many steps they take for each thing. */
const CHORE_STEPS = 100

const isInWing = ({ wings = {} }: World, room: string): boolean =>
  Object.values(wings).some(({ guestRooms }) => guestRooms.includes(room))

/** Whether a room could be somebody's for good who lives here: one that is ready, or any of the wing. */
export const canLiveIn = (
  world: World,
  state: WholeState,
  room: string,
): boolean =>
  isReadyToGive(world, state, room) ||
  (isInWing(world, room) && isFreeIn(world, state, room))

type Chore = Readonly<{
  /** Where one stands for it. */
  from: Place
  done: (state: WholeState) => WholeState
}>
type Found = Readonly<{ at: Rect; room: string; done: Chore["done"] }>

const withPutAway = (state: WholeState, id: string): WholeState => ({
  ...state,
  litter: { ...state.litter, [id]: { kind: "putAway" } },
})

/** What is to be put right next in a room and its bathroom, if anything is. */
const foundIn = (
  world: World,
  state: WholeState,
  own: string,
  config: Config,
): Found | undefined => {
  const { bin, fixtures } = world.rooms[own]
  const { bathroom } = world.guestRooms[own]
  const rooms = [own, ...(bathroom === undefined ? [] : [bathroom])]
  for (const room of rooms) {
    // What somebody else has left there isn't theirs to put away.
    const thing = litterIn(world, state, room, config).find(({ id }) =>
      Object.hasOwn(state.litter, id),
    )
    if (thing)
      return { at: thing, room, done: (now) => withPutAway(now, thing.id) }
  }
  const bed = fixtures.find(({ id }) => !state.fixtures[id].done)
  if (bed)
    return {
      ...{ at: bed, room: own },
      done: (now) => ({
        ...now,
        fixtures: { ...now.fixtures, [bed.id]: { done: true, work: 0 } },
      }),
    }
  const rail = bathroom === undefined ? undefined : world.rooms[bathroom].rail
  const towels = world.rooms[own].litter.find(
    ({ id }) => state.litter[id].kind === "used",
  )
  if (rail && towels)
    return {
      ...{ at: rail, room: bathroom! },
      done: (now) => withPutAway(now, towels.id),
    }
  const isBare = bathroom !== undefined && isRailBare(world, state, bathroom)
  if (rail && isBare && state.laundry.towels > 0) {
    const { id } = world.rooms[own].litter.find(
      ({ kind }) => kind === "towels",
    )!
    return {
      ...{ at: rail, room: bathroom! },
      done: (now) => ({
        ...withPutAway(now, id),
        laundry: { ...now.laundry, towels: now.laundry.towels - 1 },
      }),
    }
  }
  const patch = state.mud.find(
    (each) => suiteOf(world, roomAt(world, middleOf(each))) === own,
  )
  if (patch)
    return {
      ...{ at: patch, room: roomAt(world, middleOf(patch)) },
      done: (now) => ({
        ...now,
        mud: now.mud.filter(({ id }) => id !== patch.id),
      }),
    }
  if (bin && state.bins[own] > 0)
    return {
      ...{ at: bin, room: own },
      done: (now) => ({ ...now, bins: { ...now.bins, [own]: 0 } }),
    }
  return undefined
}

/** The next thing that whoever lives in a room of the wing has to do there, if there is any. */
export const choreIn = (
  world: World,
  state: WholeState,
  room: string,
  config: Config,
): Chore | undefined => {
  if (!isInWing(world, room)) return undefined
  const found = foundIn(world, state, room, config)
  return found && { from: spotFor(world, found, config), done: found.done }
}

/** Whether somebody who is at it gets one done in this step. */
export const isChoreDone = ({ step }: WholeState): boolean =>
  step % CHORE_STEPS === 0

/**
 * Where a player is shown to with the key of a room of the wing and nothing in hand: to who lives here
 * and has no room yet, before any guest.
 */
export const keyLeadsTo = (
  world: World,
  state: WholeState,
  playerId: string,
  config: Config,
): WhereTo | undefined => {
  const { town, keys, livedIn = {} } = state
  if (!town) return undefined
  const isKey = keysCarriedBy(keys, playerId).some(
    (room) => isInWing(world, room) && isFreeIn(world, state, room),
  )
  if (!isKey || allCarriedBy(state, playerId).length > 0) return undefined
  const homeless = Object.entries(town.residents).filter(
    ([who]) => !Object.values(livedIn).includes(who),
  )
  const player = state.players.find(({ id }) => id === playerId)
  if (homeless.length === 0 || !player || !canAct(player)) return undefined
  const { goals, door } = whereItGoes(world, state, player, config)
  if (goals.length > 0 || door !== null) return undefined
  const here = roomAt(world, player.place)
  const rooms = homeless.map(([, one]) => roomAt(world, one!.place))
  const near = homeless.filter((_, i) => rooms[i] === here)
  return near.length > 0
    ? { goals: near.map(([id]) => ({ kind: "guest", id })), door: null }
    : { goals: [], door: doorTowards(world, here, rooms) }
}
