import { isCatOn } from "./cat"
import type { Config } from "./config"
import { doorTowards, roomsInView } from "./doors"
import { suiteOf } from "./housework"
import { canAct } from "./interaction"
import { keepsakeOf } from "./keepsakes"
import { litterIn, outOfPlaceIn, type Lying } from "./litter"
import { isToMakeUp } from "./makingUp"
import { isMorningAfter } from "./morningAfter"
import { isClosed } from "./openRooms"
import { isReservedByWorld } from "./reserved"
import type { GameState, Player } from "./state"
import { isRailBare, usedOnRailIn } from "./towels"
import { roomAt, type World } from "./world"

/*
 * What is left to do in the room that a player is making up, for them to see: all
 * that keeps it from being fully clean (see faults.ts), but for what is in somebody's
 * hands. Where that goes is in whereTo.ts.
 */

/** A bed by its id, a rail or a bin by its room, or something on a floor. */
export type ToDo =
  | Readonly<{ kind: "bed" | "rail" | "bin"; id: string }>
  | Readonly<{ kind: "lying"; id: string; thing: Lying }>

export type LeftToDo = Readonly<{
  /** Those in view. */
  things: readonly ToDo[]
  /** The ids of the doors towards the others. */
  doors: readonly string[]
}>

const NOTHING: LeftToDo = { things: [], doors: [] }

/** All that can be done for a guest room, each with the room that it is in. */
const leftIn = (
  world: World,
  state: GameState,
  own: string,
  config: Config,
): Readonly<{ room: string; toDo: ToDo }>[] => {
  const { bathroom } = world.guestRooms[own]
  const suite = [own, ...(bathroom === undefined ? [] : [bathroom])]
  const strays = new Set(outOfPlaceIn(world, state, own).map(({ id }) => id))
  const open = Object.keys(world.rooms).filter(
    (room) => !isClosed(world, state, room),
  )
  const lying = open.flatMap((room) =>
    litterIn(world, state, room, config)
      .filter(
        ({ id }) =>
          keepsakeOf(id) === undefined &&
          (suite.includes(room) || strays.has(id)),
      )
      .map((thing) => ({
        room,
        toDo: { kind: "lying", id: thing.id, thing } as const,
      })),
  )
  const beds = world.rooms[own].fixtures.filter(
    ({ id }) => !state.fixtures[id].done || isCatOn(state, id),
  )
  const isRailToDo =
    bathroom !== undefined &&
    (isRailBare(world, state, bathroom) ||
      usedOnRailIn(world, state, bathroom).length > 0)
  return [
    ...beds.map(({ id }) => ({
      room: own,
      toDo: { kind: "bed", id } as const,
    })),
    ...(isRailToDo
      ? [{ room: bathroom, toDo: { kind: "rail", id: bathroom } as const }]
      : []),
    ...lying,
    ...(state.bins[own] > 0
      ? [{ room: own, toDo: { kind: "bin", id: own } as const }]
      : []),
  ]
}

/** What is left to do in the room this player is in, if that is to be made up. */
export const toDoFor = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): LeftToDo => {
  const here = roomAt(world, player.place)
  const own = suiteOf(world, here)
  if (
    own === undefined ||
    !canAct(state, player) ||
    // The children sleep there, and all is to do again once they have gone.
    (isMorningAfter(world, state, config) &&
      isReservedByWorld(world, state, own, config)) ||
    !isToMakeUp(world, state, own)
  )
    return NOTHING
  const inView = roomsInView(world, state.doors, here)
  const all = leftIn(world, state, own, config)
  const doors = all
    .filter(({ room }) => !inView.includes(room))
    .flatMap(({ room }) => doorTowards(world, here, [room]) ?? [])
  return {
    things: all.flatMap(({ room, toDo }) =>
      inView.includes(room) ? [toDo] : [],
    ),
    doors: [...new Set(doors)],
  }
}
