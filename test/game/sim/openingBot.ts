import { openingActOf } from "@/src/game/sim/openingActs"
import type { WholeState } from "@/src/game/sim/state"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld } from "@/src/sim/rooms"
import { findRoom, type Place } from "@/src/sim/world"
import { FLOOR, OPEN, stepTo, waysFrom } from "../../sim/bots"

/* How somebody who knows the way walks through the dark inn, and opens doors. */

const known = new Map<number, ReturnType<typeof waysFrom>>()
/** All ways to a place, with every door open. */
const waysOf = (place: Place) => {
  const cell = FLOOR.cellAt(place)
  const ways = known.get(cell) ?? waysFrom(OPEN, place)
  known.set(cell, ways)
  return ways
}

const nearestTo = (ways: ReturnType<typeof waysFrom>, to: Place): number => {
  const room = findRoom(innWorld, to)
  const farOff = (cell: number) => farBetween(FLOOR.cells[cell].at, to)
  return ways.cells
    .filter((cell) => findRoom(innWorld, FLOOR.cells[cell].at) === room)
    .reduce((best, cell) => (farOff(cell) < farOff(best) ? cell : best))
}
const goals = new Map<string, number>()

export const pressing: FightingInput = { ...NO_INPUT, interactPressed: true }

/** A step on the way to a place, or a press at a shut door that is in it. */
export const walkTo = (
  state: WholeState,
  id: string,
  to: Place,
): FightingInput => {
  const player = state.players.find((each) => each.id === id)!
  const { tap } = interactionsOf(innWorld, state, player, TOWN_CONFIG)
  if (tap?.kind === "door" && !state.doors[tap.door]) return pressing
  const ways = waysOf(player.place)
  const spot = `${to.x} ${to.y}`
  const goal = goals.get(spot) ?? nearestTo(ways, to)
  goals.set(spot, goal)
  return stepTo(player.place, ways, goal, 260)
}

/** The same until E does something of the opening there, which is then pressed. */
export const goAndPress = (
  state: WholeState,
  id: string,
  to: Place,
): FightingInput => {
  const player = state.players.find((each) => each.id === id)!
  return openingActOf(innWorld, state, player)
    ? pressing
    : walkTo(state, id, to)
}
