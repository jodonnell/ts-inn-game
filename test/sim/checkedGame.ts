import { quietInn as innWorld } from "../quietInn"
import { type GameState, type Guest } from "@/src/sim/state"
import { inRoom } from "../places"
import { busyMorning } from "./busyMorning"

/*
 * A game to change in ways that no game can be, for tests of what a state from outside is refused for.
 */

export const game = busyMorning(innWorld, { seed: 1, players: ["ann", "bob"] })

export const [ann, bob] = game.players

export const guest: Guest = {
  ...{ ...game.guests[0], plan: "walk", room: "room-3", waited: 7 },
}

export const MUD = {
  id: "mud-9-soaked-guest",
  ...inRoom("hallway", { x: 30_000, y: 25_000 }),
  ...{ width: 2400, height: 1200, work: 3 },
}

/** By somebody who has left since. */
export const payment = {
  ...{ guest: "someone", room: "room-3", amount: 50, fullPrice: 50 },
  ...{ stars: 4, paidAt: 80, reasons: ["mouse", "longWait"] as const },
}

/** A state with something in every field. */
export const state: GameState = {
  ...game,
  step: 90,
  players: [
    {
      ...ann,
      talk: { guest: guest.id, line: "assigned", since: 84 },
      said: { choice: "weHaveRoom", since: 80 },
    },
    { ...bob, workIn: 2, away: true },
  ],
  fixtures: { ...game.fixtures, "bed-1": { done: false, work: 5 } },
  keys: {
    ...game.keys,
    "room-3": { kind: "guest", id: guest.id },
    "room-1": { kind: "player", id: "bob" },
  },
  mud: [MUD],
  guests: [guest],
  payments: [payment],
}

export const copy = (data: unknown) =>
  JSON.parse(JSON.stringify(data)) as unknown
