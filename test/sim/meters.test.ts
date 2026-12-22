import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { CONFIG, type TraitId } from "@/src/sim/config"
import {
  bedtimeOf,
  levelAt,
  ratesIn,
  restingAt,
  tirednessAt,
  traitsFor,
  type Meter,
} from "@/src/sim/meters"
import type { Guest } from "@/src/sim/state"

const HOUR = 60
const DAY = 24 * HOUR
const { full, bedFrom, restedAt } = CONFIG.tiredness
const TRAITS = Object.keys(CONFIG.traits) as TraitId[]

type Someone = Pick<Guest, "trait" | "tired" | "doing">
/** Someone who has just got up, rested. */
const upAt = (trait: TraitId, at: number): Someone => {
  const { rises, falls } = CONFIG.traits[trait]
  const rates = { rises: rises.from, falls: falls.from }
  const tired = { level: restedAt, at, isFalling: false, ...rates }
  return { trait, doing: "reading", tired }
}

describe("a meter", () => {
  const meter: Meter = {
    ...{ level: 5000, at: 600, isFalling: false },
    ...{ rises: 7, falls: 5 },
  }
  const falling = { ...meter, isFalling: true }

  it("goes up or down by its own rate each minute, in whole numbers", () => {
    expect(levelAt(meter, 600, full)).toBe(5000)
    expect(levelAt(meter, 610.9, full)).toBe(5070)
    expect(levelAt(falling, 610.9, full)).toBe(4950)
  })

  it("never goes below nothing or above all of it", () => {
    expect(levelAt(meter, 1e6, full)).toBe(full)
    expect(levelAt(falling, 1e6, full)).toBe(0)
  })

  it("has rates of each guest's own, from anywhere in their ranges", () => {
    const ranges = { rises: { from: 3, to: 6 }, falls: { from: 10, to: 12 } }
    const all = Array.from({ length: 80 }, (_, seed) => ratesIn(ranges, seed))
    expect(new Set(all.map(({ rates }) => rates.rises))).toEqual(
      new Set([3, 4, 5]),
    )
    expect(new Set(all.map(({ rates }) => rates.falls))).toEqual(
      new Set([10, 11]),
    )
  })
})

describe("how tired a guest is", () => {
  it.each(TRAITS)(
    "rises faster from the evening of one's own on: %s",
    (trait) => {
      const { evening } = CONFIG.traits[trait]
      const guest = upAt(trait, evening - 5 * HOUR)
      const gained = (from: number) =>
        tirednessAt(guest, from + 30, CONFIG) - tirednessAt(guest, from, CONFIG)
      expect(gained(evening - HOUR)).toBe(30 * guest.tired.rises)
      expect(gained(evening)).toBeGreaterThan(3 * gained(evening - HOUR))
    },
  )

  it("falls the same at any hour while they sleep", () => {
    const { evening } = CONFIG.traits.ordinary
    const up = upAt("ordinary", evening - 30)
    const tired = { ...up.tired, level: full, isFalling: true }
    const asleep: Someone = { ...up, doing: "sleeping", tired }
    expect(tirednessAt(asleep, evening + 30, CONFIG)).toBe(
      full - 60 * tired.falls,
    )
  })

  it.each(TRAITS)("tells beforehand when they will go to bed: %s", (trait) => {
    for (const hour of [6, 10, 15]) {
      const guest = upAt(trait, hour * HOUR)
      const bed = bedtimeOf(guest, CONFIG)
      expect(tirednessAt(guest, bed - 1, CONFIG)).toBeLessThan(bedFrom)
      expect(tirednessAt(guest, bed, CONFIG)).toBeGreaterThanOrEqual(bedFrom)
      expect(restingAt(guest, bed - 1, CONFIG)).toBe("reading")
      expect(restingAt(guest, bed, CONFIG)).toBe("sleeping")
      // However late they got up, not into the next morning.
      expect(bed).toBeLessThan(DAY + CONFIG.newDay)
    }
  })
})

describe("a guest who has slept too little", () => {
  it.each(TRAITS)(
    "gets through the day, and is in bed soon then: %s",
    (trait) => {
      const { evening } = CONFIG.traits[trait]
      const { tired } = upAt(trait, 6 * HOUR)
      const guest = { trait, tired: { ...tired, level: bedFrom / 2 } }
      const bed = bedtimeOf(guest, CONFIG)
      expect(bed).toBeGreaterThan(evening)
      expect(bed).toBeLessThan(evening + HOUR / 2)
      expect(bed).toBeLessThan(bedtimeOf(upAt(trait, 6 * HOUR), CONFIG))
    },
  )

  it("goes to bed at any hour if they haven't slept at all", () => {
    const { tired } = upAt("nightOwl", 6 * HOUR)
    const wornOut = { ...tired, level: full }
    const guest = { trait: "nightOwl", tired: wornOut } as const
    for (const hour of [6, 12, 18])
      expect(restingAt(guest, hour * HOUR, CONFIG)).toBe("sleeping")
  })
})

describe("the secret traits", () => {
  const draws = Array.from({ length: 60 }, (_, seed) =>
    traitsFor(TRAITS.length, seed * 7919, CONFIG),
  )

  it("are all different while there are enough of them", () => {
    for (const { traits } of draws)
      expect(traits.toSorted()).toEqual(TRAITS.toSorted())
  })

  it("can each be anybody's, in any game", () => {
    for (const index of TRAITS.keys())
      expect(new Set(draws.map(({ traits }) => traits[index])).size).toBe(
        TRAITS.length,
      )
  })

  it("are for as many as there are guests, and each is somebody's", () => {
    const { traits } = traitsFor(2 * TRAITS.length + 1, 1, CONFIG)
    expect(traits).toHaveLength(2 * TRAITS.length + 1)
    for (const trait of TRAITS)
      expect(
        traits.filter((each) => each === trait).length,
      ).toBeGreaterThanOrEqual(2)
  })

  it("are secret: nothing that draws, says or shows anything asks for them", () => {
    const named = [...TRAITS, "trait"].filter((name) => name !== "ordinary")
    for (const folder of ["src/ui", "src/render", "src/session"])
      for (const file of readdirSync(folder, { recursive: true })) {
        const path = join(folder, file.toString())
        if (!/\.tsx?$/.test(path)) continue
        const code = readFileSync(path, "utf8")
        for (const name of named)
          expect(code, path).not.toMatch(new RegExp(`\\b${name}s?\\b`))
      }
  })
})
