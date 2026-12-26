import type { Rules } from "@/src/shared/session/rules"
import type { AnyState } from "@/src/shared/sim/state"
import { inputOf, PLAIN_INPUT } from "@/src/shared/sim/input"

/*
 * The smallest game there can be, for tests of what runs and sends a game and knows none:
 * each player counts up by going right. Who has counted to three is asked something.
 */

type Player = Readonly<{ id: string; count: number; said?: string }>

export type ToyState = Omit<AnyState, "players"> &
  Readonly<{
    seed: number
    players: readonly Player[]
  }>

export const ASKED = { line: "enough?", choices: ["yes"] }

const isToy = (data: unknown): data is ToyState =>
  typeof data === "object" && data !== null && "seed" in data

/** A guest sees its own count go up at once, by ten, to tell it from the real one. */
export const toyRules: Rules<ToyState> = {
  begin: ({ seed, players, scene }) => ({
    ...{ step: 0, seed, playFrom: scene ? null : 0 },
    players: players.map((id) => ({ id, count: 0 })),
  }),
  tick: (state, inputs) => ({
    ...state,
    step: state.step + 1,
    players: state.players.map((player) => {
      const { moveX, choice } = inputOf(inputs, player.id)
      const count = player.count + moveX
      return { ...player, count, ...(choice && { said: choice }) }
    }),
  }),
  askedOf: ({ players }, playerId) =>
    players.some(({ id, count }) => id === playerId && count >= 3)
      ? ASKED
      : null,
  stateOf: (data) => (isToy(data) ? data : null),
  input: PLAIN_INPUT,
  isChoice: (choice) => choice === "yes",
  foresee(_, playerId) {
    let ahead = 0
    const seen = (state: ToyState): ToyState => ({
      ...state,
      players: state.players.map((player) =>
        player.id === playerId
          ? { ...player, count: player.count + ahead }
          : player,
      ),
    })
    return {
      step: (sent) => void (ahead = sent?.input.moveX ? 10 : 0),
      receive() {},
      seen,
      frame: ({ previous, current, alpha }, ownAlpha) => ({
        ...{ previous: seen(previous), current: seen(current) },
        ...{ alpha, ownAlpha },
      }),
    }
  },
}
