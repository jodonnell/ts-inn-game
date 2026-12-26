import { expect } from "vitest"
import { ordersIn } from "@/src/sim/breakfast"
import { timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isOnPass } from "@/src/sim/pass"
import { innWorld as world } from "@/src/sim/rooms"
import { isOrderOn } from "@/src/sim/serving"
import type { Dish, GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { HUNGRY, inn, MORNING } from "./breakfastTime"
import { DAY, HOUR, NO_TROUBLE } from "./saturday"

/* Mornings of the chef in the kitchen, with orders to work off or none. */

export const MIDNIGHT = MORNING * DAY
export type Wish = readonly [Dish, number]

/** A morning before the chef comes, on which guests want these, each by an hour. */
export const ordered = (
  wishes: readonly Wish[],
  change: Partial<GameState> = {},
): GameState => {
  const start = inn(
    MIDNIGHT + CONFIG.chef.comes - 5,
    { decided: MORNING },
    {
      rooms: Object.keys(world.guestRooms).slice(0, wishes.length),
      players: { ann: world.rooms.lobby.markers.desk },
    },
  )
  expect(start.guests).toHaveLength(wishes.length)
  return {
    ...start,
    troubles: { ...NO_TROUBLE.troubles, day: MORNING },
    chef: { hired: [MORNING] },
    guests: start.guests.map((guest, i) => ({
      ...guest,
      breakfast: { what: wishes[i][0], by: MIDNIGHT + wishes[i][1] * HOUR },
    })),
    ...change,
  }
}

const orderOf = (state: GameState, guest: string) =>
  ordersIn(state).find((each) => each.guest === guest)
/** The trays that are ready on the pass, with whose they are. */
export const readyIn = (state: GameState) =>
  Object.entries(state.trays).flatMap(([id, tray]) => {
    const order = tray.for === undefined ? null : orderOf(state, tray.for)
    return order && isOnPass(world, tray, CONFIG) && isOrderOn(order, tray)
      ? [{ id, tray, order }]
      : []
  })

/** Hands each its breakfast as soon as they are up for it, and takes the tray to the sink. */
export const served = (state: GameState): GameState => {
  const now = timeOf(state, CONFIG)
  const [first] = readyIn(state).filter(
    ({ order }) => now >= order.by - CONFIG.breakfast.wakesBefore,
  )
  if (!first) return state
  const { [first.id]: _, ...trays } = state.trays
  void _
  const { sink = 0 } = state.kitchen!
  return {
    ...{ ...state, trays },
    kitchen: { ...state.kitchen!, sink: sink + 1 },
    guests: state.guests.map((guest) => {
      if (guest.id !== first.order.guest) return guest
      const { breakfast, ...fed } = guest
      void breakfast
      return fed
    }),
  }
}

export type Played = Readonly<{
  states: readonly GameState[]
  /** Each tray as it was first ready, in this order. */
  ready: readonly (ReturnType<typeof readyIn>[number] & { at: GameState })[]
}>
export const play = (
  start: GameState,
  until: number,
  between: (state: GameState) => GameState = (state) => state,
): Played => {
  const states = [start]
  const ready: Played["ready"][number][] = []
  while (timeOf(states.at(-1)!, CONFIG) < MIDNIGHT + until * HOUR) {
    const next = tick(world, between(states.at(-1)!), {}, HUNGRY)
    states.push(next)
    for (const each of readyIn(next))
      if (!ready.some(({ order }) => order.guest === each.order.guest))
        ready.push({ ...each, at: next })
  }
  return { states, ready }
}
/** The first morning after he has come in, with nobody waiting for anything. */
export const idleChef = (): GameState => play(ordered([]), 6.2).states.at(-1)!
