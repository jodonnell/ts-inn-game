import { describe, expect, it } from "vitest"
import type { Inputs } from "@/src/shared/sim/input"
import { isUnaware } from "@/src/outside/combat/sim/raid/moods"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { STREET } from "@/src/outside/town/sim/street"
import { TILE, type TownThing } from "@/src/outside/town/sim/place"
import { mapOf, TOWN } from "@/src/outside/town/sim/theMap"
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

describe("who is about on a night", () => {
  const many = (danger: (of: number) => boolean, players: string[]) => {
    let sum = 0
    for (let seed = 1; seed <= 12; seed += 1) {
      const { yard } = street(players, STREET, seed)
      sum += Object.values(yard.foes).filter(({ mind }) => {
        const den = STREET.dens.find(
          ({ x, y }) => x === mind!.x && y === mind!.y,
        )
        return den && danger(den.danger)
      }).length
    }
    return sum / STREET.dens.filter((den) => danger(den.danger)).length
  }

  it("is more the further it is from the inn, and more for two", () => {
    const alone = many((each) => each <= 2, ["ann"])
    expect(many((each) => each >= 3, ["ann"])).toBeGreaterThan(alone)
    expect(many((each) => each <= 2, ["ann", "bo"])).toBeGreaterThan(alone)
  })

  it("is of every kind sooner or later, and none of them knows of anybody", () => {
    const foes = [1, 2, 3, 4, 5, 6].flatMap((seed) =>
      Object.values(street(["ann"], mapOf("old"), seed).yard.foes),
    )
    expect(new Set(foes.map(({ kind }) => kind))).toEqual(
      new Set(["runner", "spitter", "hider", "caller", "last"]),
    )
    expect(foes.every(isUnaware)).toBe(true)
  })

  it("is another each night, with the largest only where it is worst", () => {
    const nights = [1, 2, 3, 4].map((seed) => street(["ann"], STREET, seed))
    const kinds = nights.map(({ yard }) =>
      JSON.stringify(Object.values(yard.foes).map(({ kind, x }) => [kind, x])),
    )
    expect(new Set(kinds).size).toBe(4)
    const worst = STREET.dens.filter(({ danger }) => danger === 4)
    for (const { yard } of nights)
      for (const foe of Object.values(yard.foes))
        if (foe.kind === "last")
          expect(worst.some(({ x, y }) => x === foe.x && y === foe.y)).toBe(
            true,
          )
  })

  it("sits where the map has seats, looking where they do, and not all of them always", () => {
    const seats = TOWN.dens.filter(({ sits }) => sits)
    const nights = [1, 2, 3, 4, 5, 6].map((seed) =>
      Object.values(street(["ann"], TOWN, seed).yard.foes).filter(
        ({ mind }) => mind!.sits,
      ),
    )
    for (const sitting of nights) {
      expect(sitting.length).toBeGreaterThan(seats.length / 3)
      for (const { x, y, way, mind } of sitting) {
        const seat = seats.find((each) => each.x === x && each.y === y)!
        expect(way).toBe(seat.sits!.way)
        expect(mind!.sits).toBe(seat.sits!.sleeps ? "asleep" : "awake")
      }
    }
    expect(new Set(nights.map(({ length }) => length)).size).toBeGreaterThan(1)
  })
})
