import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { PORTRAIT_REMARKS } from "@/src/sim/passingBy"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { frozenTick } from "./frozen"
import { passing } from "./passerBy"

/*
 * The portrait of the manager in the lobby, which does nothing at all: see passingBy.ts.
 */

const { lobby, hallway } = world.rooms
/** What is said over a while by somebody who comes past Ann, who stands here. */
const saidTo = (
  place: GameState["players"][number]["place"],
  innOwns: GameState["innOwns"],
  from = lobby.markers["front-door"],
) =>
  new Set(
    Array.from({ length: 12 }, (_, i) => {
      const start = passing(
        { place: from },
        { innOwns, players: [{ id: "ann", place }] },
      )
      let state: GameState = { ...start, step: start.step + i }
      for (let steps = 0; steps < 8 * CONFIG.stepsPerSecond; steps += 1) {
        state = frozenTick(world, state)
        const line = state.guests[0].says?.line
        if (line) return line
      }
      return undefined
    }),
  )
const HUNG = ["portrait"] as const

describe("the portrait of the manager", () => {
  it("is remarked on by guests who pass a player in the lobby, among all else", () => {
    const said = saidTo(world.desk, HUNG)
    const ofIt = PORTRAIT_REMARKS.filter((line) => said.has(line))
    expect(ofIt.length).toBeGreaterThan(0)
    expect(said.size).toBeGreaterThan(ofIt.length)
  })

  it("isn't before it hangs there, nor anywhere else", () => {
    const { "room-1-door": there, "lobby-door": from } = hallway.markers
    for (const said of [saidTo(world.desk, []), saidTo(there, HUNG, from)])
      for (const line of PORTRAIT_REMARKS) expect(said).not.toContain(line)
  })

  it("does nothing at all", () => {
    const [without, withIt] = [[], HUNG].map((innOwns) => {
      let state = passing({}, { innOwns })
      for (let i = 0; i < 200; i += 1) state = frozenTick(world, state)
      expect(stateOf(state, world)).toBe(state)
      return state
    })
    expect({ ...withIt, innOwns: [] }).toEqual(without)
    expect(happinessOf(withIt.guests[0])).toBe(happinessOf(without.guests[0]))
  })

  it("costs more than anything that does something", () => {
    const { portrait, ...others } = CONFIG.innShop
    for (const { price } of Object.values(others))
      expect(portrait.price).toBeGreaterThan(price)
  })
})
