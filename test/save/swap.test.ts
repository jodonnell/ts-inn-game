import { towelsOf } from "../sim/towelsOf"
import { expect, it } from "vitest"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { SALLY } from "@/src/sim/housework"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type Bob, type GameState } from "@/src/sim/state"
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

/** The goose is after one of them, and has bitten the other, or was after a guest. */
const goosed = (["player", "guest"] as const).map((kind): GameState => ({
  ...played[0],
  goose: {
    ...{ place: played[0].players[0].place, does: "stalks", since: 0 },
    after: { kind, id: kind === "player" ? "ann" : played[0].guests[0].id },
    last: { kind: "player", id: "bob" },
  },
}))
states.push(...goosed)
/** And a dog is led by one of them. */
const { place } = played[0].players[0]
states.push({
  ...played[0],
  dog: {
    ...{ place, owner: played[0].guests[0].id, random: 1 },
    ...{ does: "led", leader: "ann", until: 0, sinceMud: 0 },
  },
})

/** A guest with the hiccups has seen one of them. */
const [hiccuper, ...others] = played[0].guests
const hiccups = { until: 0, seen: [{ player: "ann", at: 0 }] }
states.push({
  ...played[0],
  guests: [{ ...hiccuper, hiccups }, ...others],
})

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

it("swaps who carries luggage, but for what guests have of their own", () => {
  const [game] = played
  const held = (by: string) => ({ kind: "carried", by }) as const
  const own = { "holdall-2-guest-1": held("guest-1") }
  const luggage = { ...own, "holdall-1-guest-1": held("ann") }
  expect(swapPlayers({ ...game, luggage }).luggage).toEqual({
    ...{ ...own, "holdall-1-guest-1": held("bob") },
  })
})

it("swaps who has the washer by its cord", () => {
  const [game] = played
  const { place } = game.players[0]
  const does = "off" as const
  const walker = { place, random: 1, began: 0, does, since: 0, by: "ann" }
  expect(swapPlayers({ ...game, walker }).walker?.by).toBe("bob")
})

it("leaves Sally what she has in hand", () => {
  const [game] = played
  const bags = { "bag-a": { kind: "carried", by: SALLY } } as const
  expect(swapPlayers({ ...game, bags }).bags).toEqual(bags)
})

it("swaps who has Bob along, and who has thrown a snowball", () => {
  const [game] = played
  const { place } = game.players[0]
  const bob: Bob = {
    ...{ look: 0, wife: game.guests[0].id, place, since: 0, tried: [] },
    ...{ does: "follows", by: "ann" },
  }
  expect(swapPlayers({ ...game, strayBob: bob }).strayBob?.by).toBe("bob")
  const ball = { from: place, to: place, since: 0, lands: 9 }
  const balls = [
    { ...ball, by: "ann", at: "neighbor-1" },
    { ...ball, by: "neighbor-1" },
  ]
  const snowFight = { since: 0, random: 1, fighters: [], balls }
  expect(swapPlayers({ ...game, snowFight }).snowFight?.balls).toEqual([
    { ...ball, by: "bob", at: "neighbor-1" },
    { ...ball, by: "neighbor-1" },
  ])
})
