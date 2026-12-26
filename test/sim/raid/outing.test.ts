import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { innWorld } from "@/src/sim/rooms"
import { outing } from "@/src/sim/raid/outing"
import { tick } from "@/src/sim/tick"
import type { Inputs } from "@/src/sim/input"
import type { GameState } from "@/src/sim/state"
import { arenaOf } from "@/src/sim/yard/arena"
import { farBetween } from "@/src/sim/yard/geometry"
import { doing } from "../yard/play"

const begin = (players = ["ann"]) => outing(innWorld, { seed: 3, players })
const after = (game: GameState, steps: number, inputs: Inputs = {}) => {
  let now = game
  for (let i = 0; i < steps; i += 1) now = tick(innWorld, now, inputs)
  return now
}

describe("going out", () => {
  it("begins before the inn's door, with somebody about in the town", () => {
    const { yard } = begin(["ann", "bob"])
    const { starts } = arenaOf("raid")
    expect(yard!.raid).toBeDefined()
    expect(Object.values(yard!.fighters)).toMatchObject([starts[0], starts[1]])
    expect(Object.keys(yard!.foes).length).toBeGreaterThan(10)
  })

  it("is a state that may come from a friend's window", () => {
    const game = after(begin(["ann", "bob"]), 30, { ann: doing({ way: 0 }) })
    const sent: unknown = JSON.parse(JSON.stringify(game))
    expect(stateOf(sent, innWorld)).toEqual(game)
  })

  it("has nobody come who hasn't been there from the start", () => {
    const game = begin()
    const later = after(game, 200)
    expect(Object.keys(later.yard!.foes)).toEqual(Object.keys(game.yard!.foes))
    expect(later.yard!.phase.kind).toBe("fight")
  })

  it("leaves whoever stays at the door in peace for a while", () => {
    const game = begin()
    const { yard } = after(game, 200)
    expect(yard!.fighters.ann.hearts).toBe(game.yard!.fighters.ann.hearts)
    for (const foe of Object.values(yard!.foes))
      expect(farBetween(foe, yard!.fighters.ann)).toBeGreaterThan(5 * 3200)
  })

  it("knows since when somebody has stood still", () => {
    const game = after(begin(), 5)
    const { stands } = game.yard!.fighters.ann
    expect(stands).toBeDefined()
    expect(after(game, 10).yard!.fighters.ann.stands).toBe(stands)
    const walking = after(game, 3, { ann: doing({ way: 0 }) })
    expect(walking.yard!.fighters.ann.stands).toBeUndefined()
  })
})
