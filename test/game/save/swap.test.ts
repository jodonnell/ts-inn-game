import { expect, it } from "vitest"
import { gameRules } from "@/src/game/session/rules"
import { openingInTown } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { swapPlayers } from "@/src/save/swap"
import { innWorld } from "@/src/sim/rooms"
import { CAREFUL, CLUMSY, playTown } from "../sim/bots"
import { begun } from "../sim/days"

/* A friend keeps a game as its first player: also what they each have in the town and out there. */

const ids = ["p1", "p2"]
const played: WholeState[] = [
  openingInTown(innWorld, { seed: 5, players: ids }),
]
playTown(begun(ids), [CAREFUL, CLUMSY], 1, {
  isPlain: true,
  onStep: (state) => state.step % 101 === 0 && void played.push(state),
})

/** The same with each name in it changed for the other, wherever it stands. */
const renamed = (state: WholeState) =>
  JSON.parse(
    JSON.stringify(state).replace(/"p([12])"/g, (_, one) =>
      one === "1" ? '"p2"' : '"p1"',
    ),
  ) as WholeState

it("has each of two players be the other in all of the town", () => {
  expect(played.some(({ yard }) => yard)).toBe(true)
  for (const state of played) {
    const swapped = swapPlayers(state)
    const { players, ...rest } = renamed(state)
    expect(swapped).toStrictEqual({ ...rest, players: players.toReversed() })
    expect(gameRules.stateOf(swapped)).not.toBeNull()
    expect(swapPlayers(swapped)).toStrictEqual(state)
  }
})
