import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { createGame, type GameState } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { findRoom, type Place } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, HOUR } from "./saturday"

/*
 * An inn in which nothing is to be done but what is run down about it: for tests of what
 * players do about that.
 */

const { unitsPerTile } = CONFIG
export const NOW = 12 * HOUR
const PRESS: PlayerInput = {
  ...NO_INPUT,
  interactPressed: true,
  interactHeld: true,
}
const HOLD: PlayerInput = { ...NO_INPUT, interactHeld: true }
export const start = createGame(world, { seed: 1, players: ["ann", "bob"] })

/** Everywhere in a room where somebody can stand. */
export const spotsIn = (name: string): Place[] => {
  const room = world.rooms[name]
  const all: Place[] = []
  for (let x = room.x; x <= room.x + room.width; x += unitsPerTile / 4)
    for (let y = room.y; y <= room.y + room.height; y += unitsPerTile / 4)
      if (
        findRoom(world, { x, y }) === name &&
        !isStuck({ x, y }, room, CONFIG)
      )
        all.push({ x, y })
  return all
}

/** Players at these places, with nobody else there and nothing lying about. */
export const innWith = (
  places: Record<string, Place>,
  change: Partial<GameState> = {},
) =>
  at(
    {
      ...{ ...start, mud: [], guests: [] },
      phone: { ...start.phone, day: 0 },
      litter: Object.fromEntries(
        Object.keys(start.litter).map((id) => [id, { kind: "putAway" }]),
      ),
      players: Object.entries(places).map(([id, place]) => ({ id, place })),
      ...change,
    },
    NOW,
  )

export const holdAt = (state: GameState, player = state.players[0]) =>
  interactionsOf(world, state, player, CONFIG).hold

export const run = (
  from: GameState,
  steps: number,
  inputs: (i: number) => Inputs,
) => {
  let state = from
  for (let i = 0; i < steps; i += 1) state = frozenTick(world, state, inputs(i))
  return state
}

/** These players press E and hold it for so many steps. */
export const workAt = (
  from: GameState,
  ids: readonly string[],
  steps: number,
) =>
  run(from, steps, (i) =>
    Object.fromEntries(ids.map((id) => [id, i === 0 ? PRESS : HOLD])),
  )
