import type { Config } from "./config"
import { isInDoorway } from "./doors"
import { withLinenUsed } from "./linen"
import { thingOf } from "./litter"
import {
  doorsForThem,
  isAllOver,
  leavesNow,
  messAt,
  paysFor,
} from "./morningAfter"
import { amountFor, tipFor } from "./money"
import { withPatch } from "./mud"
import type { GameState, Mud } from "./state"
import { VISITOR } from "./ending"
import type { World } from "./world"
import { KIDS } from "./morningPlan"

/*
 * What the morning after the ending of the first day does to the inn: see
 * morningAfter.ts.
 */

/** The doors with those open that they go through, and shut again after the last. */
const doorsAfter = (
  world: World,
  state: GameState,
  config: Config,
): GameState["doors"] => {
  const [before, now] = [state.step - 1, state.step].map((step) =>
    doorsForThem(world, { ...state, step }, config),
  )
  if (before.length === 0 && now.length === 0) return state.doors
  const doors = Object.values(world.rooms).flatMap((room) => room.doors)
  const shut = before.filter((id) => {
    const door = doors.find((each) => each.id === id)!
    // Nobody is shut in it.
    return !now.includes(id) && !isInDoorway(door, state, config)
  })
  const changed = [
    ...now.map((id) => [id, true] as const),
    ...shut.map((id) => [id, false] as const),
  ].filter(([id, isOpen]) => state.doors[id] !== isOpen)
  return changed.length === 0
    ? state.doors
    : { ...state.doors, ...Object.fromEntries(changed) }
}

/** The state with what the children have left on the floors, if that turns out now. */
const withMess = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const mess = messAt(world, state, config)
  if (!mess) return state
  const { mudPatch } = config
  const patches = mess.mud.map(({ x, y }, i): Mud => ({
    id: `mud-${state.step + i}${KIDS}`,
    ...{ width: mudPatch.width, height: mudPatch.height },
    ...{ x: x + mudPatch.x, y: y + mudPatch.y, work: 0 },
  }))
  const dropped = mess.things
    // Nothing that somebody has in hand, or that lies elsewhere already
    .filter(({ id }) => state.litter[id].kind === "putAway")
    .map(({ id, at }) => {
      const { width, height } = thingOf(world, id).thing
      const [x, y] = [
        at.x - Math.floor(width / 2),
        at.y - Math.floor(height / 2),
      ]
      return [id, { kind: "floor", x, y }] as const
    })
  return {
    ...state,
    mud: patches.reduce(withPatch, state.mud),
    litter: { ...state.litter, ...Object.fromEntries(dropped) },
  }
}

/** Whether they had the key of a room, and not a guest who was still there. */
const isInTheirHand = ({ keys }: GameState, room: string) => {
  const holder = keys[room]
  return (
    typeof holder === "object" &&
    holder.kind === "guest" &&
    holder.id === VISITOR
  )
}

/** The state after a step of play, with what the children of that morning do in it. */
export const stepMorning = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  if (before.visit === null) return before
  if (isAllOver(world, before, config)) return { ...before, visit: null }
  const state = withMess(world, before, config)
  const doors = doorsAfter(world, state, config)
  const left = leavesNow(world, state, config)
  // Whoever brought them has slept in a bed, as any guest.
  const after =
    left !== null && isInTheirHand(state, left)
      ? withLinenUsed(world, state, left)
      : state
  const room = paysFor(world, state, config)
  if (room === null || !isInTheirHand(state, room))
    return doors === state.doors && after === state
      ? state
      : { ...after, doors }
  // They pay by their stars, as any guest.
  const fullPrice = config.roomPrices[room]
  const stars = config.stars.most
  const paid = {
    ...{ guest: VISITOR, room, fullPrice, stars, reasons: [] },
    amount: amountFor(fullPrice, stars, config) + tipFor(state, stars, config),
    paidAt: state.step,
  }
  return {
    ...{ ...after, doors, payments: [...state.payments, paid] },
    keys: { ...state.keys, [room]: "rack" },
  }
}
