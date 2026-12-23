import { towelsOf } from "../sim/towelsOf"
import { expect, it } from "vitest"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { SALLY } from "@/src/sim/housework"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { playTogether } from "./stories"

const players = ["ann", "bob"]
const scene = createGame(innWorld, { seed: 1, players, scene: true })
const played = playTogether().history
/** A scene that one of two has asked to skip, and a whole story of theirs. */
const states = [
  tick(innWorld, scene, { ann: { ...NO_INPUT, interactPressed: true } }),
  ...played,
  /** One of them is in bed, and reads the report. */
  {
    ...played[0],
    players: played[0].players.map((each, index) =>
      index === 0 ? { ...each, inBed: 0, reads: 1 } : each,
    ),
  },
]

/** The same with each name in it changed for the other, wherever it stands. */
const renamed = (state: GameState) => {
  const text = JSON.stringify(state).replace(/ann|bob/g, (name) =>
    name === "ann" ? "bob" : "ann",
  )
  return JSON.parse(text) as GameState
}

it("has each of two players be the other, wherever the game names them", () => {
  for (const state of states) {
    const { players, ...rest } = renamed(state)
    expect(
      swapPlayers(state),
      "Does the game name a player somewhere new? Swap it in src/save/swap.ts",
    ).toEqual({ ...rest, players: players.toReversed() })
  }
})

it("gives a game that can be gone on with, and back the same one", () => {
  for (const state of states) {
    const swapped = swapPlayers(state)
    expect(stateOf(swapped, innWorld)).toBe(swapped)
    expect(swapped.players.map(({ id }) => id)).toEqual(["ann", "bob"])
    expect(swapPlayers(swapped)).toEqual(state)
  }
})

it("swaps who carries a bag, or a towel from the closet", () => {
  const [game] = played
  const towels = towelsOf("ann", "bob")
  expect(swapPlayers({ ...game, towels }).towels).toEqual(
    towelsOf("bob", "ann"),
  )
  const bags = { "bag-a": { kind: "carried", by: "ann" } } as const
  expect(swapPlayers({ ...game, bags }).bags).toEqual({
    "bag-a": { kind: "carried", by: "bob" },
  })
})

it("leaves Sally what she has in hand", () => {
  const [game] = played
  const bags = { "bag-a": { kind: "carried", by: SALLY } } as const
  expect(swapPlayers({ ...game, bags }).bags).toEqual(bags)
})
