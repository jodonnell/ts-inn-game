import { describe, expect, it } from "vitest"
import type { Inputs } from "@/src/shared/sim/input"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { TILE, type TownThing } from "@/src/outside/town/sim/place"
import { farBetween, TURN } from "@/src/outside/combat/sim/yard/geometry"
import { doing } from "../../combat/sim/yard/play"
import {
  at,
  FIELD,
  played,
  street,
  withFighter,
  withFoe,
  type Street,
} from "./field"

const WEST = TURN / 2
const there = withFighter(street(), at(20, 20))
const { sight } = RAID.foes
/** Long enough to be sure of somebody */
const WHILE = 40
const chases = (all: readonly Street[]) =>
  all.some(({ yard }) => yard.foes.foe.mind!.mood === "chases")
const moodAfter = (from: Street, inputs: Inputs, steps = 2) =>
  played(from, steps, inputs).at(-1)!.yard.foes.foe.mind!.mood

/* What they see, hear and do is in test/outside/combat/sim/raid: this is whether it is so in the street too. */

describe("who is about in the street", () => {
  const near = (sight.near + sight.far) / 2 / TILE

  it("sees who is before them, and not who is behind", () => {
    const seen = withFoe(there, at(20 + near, 20), { way: WEST })
    const unseen = withFoe(there, at(20 + near, 20), { way: 0 })
    expect(chases(played(seen, WHILE))).toBe(true)
    expect(chases(played(unseen, WHILE))).toBe(false)
  })

  it("doesn't see through a wall, but over what is low and through glass", () => {
    const wall = { ...at(22, 16), width: TILE / 2, height: 8 * TILE }
    const seen = withFoe(there, at(20 + near, 20), { way: WEST })
    const sees = (more: Omit<TownThing, keyof typeof wall>) => {
      const map = { ...FIELD, things: [{ ...wall, ...more }] }
      return chases(played(seen, WHILE, {}, { map }))
    }
    expect(sees({ kind: "wall" })).toBe(false)
    expect(sees({ kind: "wall", glass: true })).toBe(true)
    expect(sees({ kind: "counter", low: true })).toBe(true)
  })

  it("hears a shot from afar and a run from near, but hardly a walk", () => {
    const { shot, run, walk } = RAID.noises
    const [aim, way] = [TURN / 4, TURN / 4]
    const hears = (far: number, input: ReturnType<typeof doing>) =>
      moodAfter(withFoe(there, at(20 + far / TILE, 20)), { ann: input }) !==
      "dozes"
    expect(hears(shot - TILE, doing({ aim, shoots: true }))).toBe(true)
    expect(hears(shot + TILE, doing({ aim, shoots: true }))).toBe(false)
    expect(hears(run - TILE, doing({ aim, way }, { runs: true }))).toBe(true)
    expect(hears(walk + TILE, doing({ aim, way }))).toBe(false)
  })

  it("goes after who they have seen", () => {
    const begun = withFoe(there, at(20 + near, 20), { way: WEST })
    const all = played(begun, 80)
    const far = ({ yard }: Street) =>
      farBetween(yard.foes.foe, yard.fighters.ann)
    expect(Math.min(...all.map(far))).toBeLessThan((near * TILE) / 2)
  })
})
