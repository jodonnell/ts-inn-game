import { describe, expect, it } from "vitest"
import { NIGHT } from "@/src/sim/town/numbers"
import { STREET } from "@/src/sim/town/street"
import { TILE } from "@/src/sim/town/place"
import { farBetween, TURN } from "@/src/sim/yard/geometry"
import { doing } from "../yard/play"
import {
  at,
  FIELD,
  played,
  street,
  withFighter,
  withFoe,
  withNight,
} from "./field"

const WEST = TURN / 2
const there = withFighter(street(), at(20, 20))
const isAfter = (all: ReturnType<typeof played>) =>
  all.at(-1)!.night.minds.foe.after !== undefined

describe("who wanders about the street", () => {
  it("notices who is before them, and not who is behind", () => {
    const by = NIGHT.sees / TILE - 1
    const seen = withFoe(there, at(20 + by, 20), { way: WEST })
    const unseen = withFoe(there, at(20 + by, 20), { way: 0 })
    expect(isAfter(played(seen, 2))).toBe(true)
    expect(isAfter(played(unseen, 2))).toBe(false)
  })

  it("notices who is very near, however they look", () => {
    const by = NIGHT.feels / TILE - 0.3
    expect(isAfter(played(withFoe(there, at(20 + by, 20)), 2))).toBe(true)
  })

  it("doesn't see through a wall, but over what is low", () => {
    const wall = { ...at(22, 16), width: TILE / 2, height: 8 * TILE }
    const seen = withFoe(there, at(25, 20), { way: WEST })
    const high = { ...FIELD, things: [{ ...wall, kind: "wall" }] }
    const low = {
      ...FIELD,
      things: [{ ...wall, kind: "counter", low: true as const }],
    }
    expect(isAfter(played(seen, 2, {}, { map: high }))).toBe(false)
    expect(isAfter(played(seen, 2, {}, { map: low }))).toBe(true)
  })

  it("comes when somebody shoots near them, or hits them", () => {
    const by = NIGHT.hears / TILE
    const shooting = { ann: doing({ aim: TURN / 4, shoots: true }) }
    const near = withFoe(there, at(20 + by - 1, 20))
    const far = withFoe(there, at(20 + by + 2, 20))
    expect(isAfter(played(near, 2, shooting))).toBe(true)
    expect(isAfter(played(far, 2, shooting))).toBe(false)
    const hitting = { ann: doing({ aim: 0, shoots: true }) }
    expect(isAfter(played(far, 16, hitting))).toBe(true)
  })

  it("goes after who they have noticed", () => {
    const begun = withFoe(there, at(26, 20), { way: WEST })
    const { yard } = played(begun, 20).at(-1)!
    expect(farBetween(yard.foes.foe, yard.fighters.ann)).toBeLessThan(6 * TILE)
  })

  it("forgets about who has got away, and goes back", () => {
    const from = at(30, 20)
    const begun = withFoe(there, from, { way: WEST })
    const chased = withNight(begun, {
      minds: { foe: { ...from, wanders: 0, after: 0 } },
    })
    const away = withFighter(chased, at(50, 3))
    const all = played(away, NIGHT.forgets + 20)
    expect(isAfter(all)).toBe(false)
  })

  it("stays about where they belong as long as nobody comes", () => {
    const begun = withFoe(withFighter(street(), at(2, 2)), at(40, 20))
    const roaming = withNight(begun, {
      minds: { foe: { ...at(40, 20), wanders: 2 * TILE } },
    })
    const all = played(roaming, 400).map(({ yard }) => yard.foes.foe)
    const far = all.map((foe) => farBetween(foe, at(40, 20)))
    expect(Math.max(...far)).toBeGreaterThan(TILE / 2)
    expect(Math.max(...far)).toBeLessThan(2.2 * TILE)
  })
})

describe("who is about on a night", () => {
  const many = (danger: (of: number) => boolean, players: string[]) => {
    let sum = 0
    for (let seed = 1; seed <= 12; seed += 1) {
      const { night } = street(players, STREET, seed)
      sum += Object.values(night.minds).filter((mind) => {
        const den = STREET.dens.find(({ x, y }) => x === mind.x && y === mind.y)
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
})
