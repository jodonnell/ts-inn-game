import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { hintFor, tapMarkOf } from "@/src/ui/hud/taps"
import { roomAt } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { TAP } from "./states"

/*
 * The switch in the manager's room, of the neon sign out front: see vacancy.ts.
 */

const { switch: area, sign } = world.vacancy!
const { x, y, width, height } = area
const BELOW = {
  x: x + width / 2,
  y: y + height + CONFIG.playerHalfSize + 1,
}
const begin = (players: readonly string[] = ["ann"]): GameState => {
  const state = createGame(world, { seed: 1, players })
  const all = state.players.map((each) => ({ ...each, place: BELOW }))
  return { ...state, players: all }
}
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

describe("the switch of the sign", () => {
  it("is in the room that players start in, and the sign out in the street", () => {
    const [start] = world.playerStarts
    expect(roomAt(world, BELOW)).toBe(roomAt(world, start))
    expect(roomAt(world, sign)).toBe(roomAt(world, world.wayOut!))
  })

  it("puts the sign out, and on again", () => {
    const on = begin()
    expect(tapOf(on)).toEqual({ kind: "flipSign", lights: false })
    const off = tick(world, on, { ann: TAP })
    expect(off.noVacancy).toBe(true)
    expect(tapOf(off)).toEqual({ kind: "flipSign", lights: true })
    expect(tick(world, off, { ann: TAP })).not.toHaveProperty("noVacancy")
  })

  it("is out of reach from elsewhere", () => {
    const on = begin()
    const [ann] = on.players
    const place = world.desk
    expect(tapOf({ ...on, players: [{ ...ann, place }] })).not.toMatchObject({
      kind: "flipSign",
    })
  })

  it("does the same for two who press at once as for one", () => {
    const state = begin(["ann", "bob"])
    expect(tick(world, state, { ann: TAP, bob: TAP }).noVacancy).toBe(true)
  })

  it("is marked, with what E does", () => {
    const on = begin()
    const tapped = (state: GameState) => {
      const [player] = state.players
      const tap = tapOf(state)!
      return {
        mark: tapMarkOf(world, state, player, tap, CONFIG),
        hint: hintFor(world, state, player, tap),
      }
    }
    expect(tapped(on)).toEqual({
      mark: { kind: "switch", id: "vacancy", area },
      hint: { kind: "putOutSign" },
    })
    expect(tapped({ ...on, noVacancy: true }).hint).toEqual({
      kind: "lightSign",
    })
  })
})
