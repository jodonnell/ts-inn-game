import { describe, expect, it } from "vitest"
import { Color } from "three"
import { daylightAt } from "@/src/render/daylight"
import { inRain, inStorm, litBy } from "@/src/render/storm"
import { flashAt } from "@/src/shared/render/lightning"
import { minuteOfDayAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { stormStrengthAt, strikesOf } from "@/src/sim/storm"

it("lights the room by lightning now and then in the first storm, but far from every time", () => {
  const strikes = strikesOf()
  const brightest = strikes.map(({ step }) =>
    Math.max(...[2, 3, 4].map((i) => flashAt(strikes, step + i, false).room)),
  )
  const lit = brightest.filter((light) => light > 0.5)
  expect(lit.length).toBeGreaterThan(strikes.length / 5)
  expect(lit.length).toBeLessThan((strikes.length * 2) / 3)
  expect(Math.min(...brightest)).toBe(0)
})

const brightness = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const saturation = (color: Color) => color.getHSL({ h: 0, s: 0, l: 0 }).s

describe("the light in a storm", () => {
  const DARK = { room: 0, sky: 0 }
  const START = 5 * 60 + 32
  const MORNING = 8 * 60

  it("is that of the day when there is none", () => {
    const day = daylightAt(MORNING)
    expect(inStorm(day, 0, DARK)).toEqual(day)
    expect(day.rain).toBe(0)
  })

  it("is grey and dim, with rain, the lamps on and no sun", () => {
    for (const minute of [START, MORNING]) {
      const day = daylightAt(minute)
      const storm = inStorm(day, 1, DARK)
      expect(storm.rain).toBe(1)
      expect(storm.sun.strength).toBe(0)
      expect(storm.lamps).toBeGreaterThan(0.9)
      for (const part of ["key", "sky"] as const) {
        expect(storm[part].strength, part).toBeLessThan(day[part].strength)
        expect(storm[part].strength, part).toBeGreaterThan(0)
      }
      const { high } = storm.pane
      expect(saturation(high)).toBeLessThan(0.45)
      expect(saturation(storm.outside)).toBeLessThan(0.45)
    }
  })

  it("gives way to the day little by little", () => {
    const [none, half, full] = [0, 0.5, 1].map((strength) =>
      inStorm(daylightAt(MORNING), strength, DARK),
    )
    for (const { sun, sky, rain } of [half]) {
      expect(sun.strength).toBeCloseTo(none.sun.strength / 2)
      expect(sky.strength).toBeLessThan(none.sky.strength)
      expect(sky.strength).toBeGreaterThan(full.sky.strength)
      expect(rain).toBe(0.5)
    }
  })

  it("comes coldly through the windows in a near flash", () => {
    const dark = inStorm(daylightAt(START), 1, DARK)
    const lit = inStorm(daylightAt(START), 1, { room: 1, sky: 1 })
    expect(lit.sun.strength).toBeGreaterThan(10)
    expect(lit.sun.color.b).toBeGreaterThan(lit.sun.color.r)
    expect(lit.glow.strength).toBeGreaterThan(dark.glow.strength)
    expect(lit.sky.strength).toBeGreaterThan(dark.sky.strength)
    expect(brightness(lit.pane.high)).toBeGreaterThan(
      4 * brightness(dark.pane.high),
    )
    expect(lit.lamps).toBe(dark.lamps)
  })

  it("only lightens the sky in a far flash", () => {
    const dark = inStorm(daylightAt(START), 1, DARK)
    const lit = inStorm(daylightAt(START), 1, { room: 0, sky: 0.4 })
    expect(lit).toEqual({ ...dark, pane: lit.pane })
    expect(brightness(lit.pane.low)).toBeGreaterThan(
      1.5 * brightness(dark.pane.low),
    )
  })

  it("is faint and cold in a room with its lamps off", () => {
    const day = daylightAt(START)
    const lit = inStorm(day, 1, DARK)
    const dark = inStorm(day, 1, DARK, 0)
    expect(dark.lamps).toBe(0)
    expect(dark.sun.strength).toBe(0)
    for (const part of ["key", "sky"] as const) {
      const { color, strength } = dark[part]
      // Little of it, but enough to make things out.
      expect(strength, part).toBeLessThan(0.6 * lit[part].strength)
      expect(strength, part).toBeGreaterThan(0.1 * lit[part].strength)
      expect(color.b, part).toBeGreaterThan(1.3 * color.r)
    }
    // Most of what there is comes from the windows.
    expect(dark.glow.strength).toBeGreaterThan(0.3 * lit.glow.strength)
    expect(brightness(dark.outside)).toBeLessThan(brightness(lit.outside))
    expect(dark.rain).toBe(1)
  })

  it("comes as strongly in a flash with the lamps off, and further in", () => {
    const day = daylightAt(START)
    const added = (lamps: number) => {
      const [before, flash] = [DARK, { room: 1, sky: 1 }].map((each) =>
        inStorm(day, 1, each, lamps),
      )
      return {
        ...{ sun: flash.sun.strength, pane: flash.pane },
        sky: flash.sky.strength - before.sky.strength,
      }
    }
    expect(added(0).sun).toBe(added(1).sun)
    expect(added(0).sky).toBeGreaterThan(1.5 * added(1).sky)
    expect(added(0).pane).toEqual(added(1).pane)
  })

  it("warms up evenly as the lamps come on", () => {
    const day = daylightAt(START)
    const [off, half, on] = [0, 0.5, 1].map((lit) => inStorm(day, 1, DARK, lit))
    expect(half.lamps).toBeCloseTo(0.5)
    expect(half.key.strength).toBeCloseTo(
      (off.key.strength + on.key.strength) / 2,
    )
    expect(on).toEqual(inStorm(day, 1, DARK))
  })

  it("is as dark at night with the lamps off, but for the sky", () => {
    const day = daylightAt(23 * 60)
    const [night, dark] = [1, 0].map((lit) => inStorm(day, 1, DARK, lit, 1))
    expect(dark.lamps).toBe(0)
    expect(dark.sky.strength).toBeLessThan(night.sky.strength)
    expect(dark.pane).toEqual(night.pane)
  })

  it("is dark in no storm with the lamps off, but for the sun", () => {
    const day = daylightAt(23 * 60)
    expect(litBy(day, 1)).toEqual(day)
    const noon = daylightAt(12 * 60)
    for (const lit of [day, noon]) {
      const dark = litBy(lit, 0)
      expect(dark.lamps).toBe(0)
      expect(dark.sun).toEqual(lit.sun)
      expect(dark.key.strength).toBeLessThan(lit.key.strength)
      expect(dark.sky.strength).toBeLessThan(lit.sky.strength)
      expect(dark.key.strength).toBeGreaterThan(0)
    }
  })

  it("is dark at night, darker than a clear one, with rain and the lamps on", () => {
    const LATE = 23 * 60
    const day = inStorm(daylightAt(MORNING), 1, DARK)
    const clear = daylightAt(LATE)
    const night = inStorm(clear, 1, DARK, 1, 1)
    expect(night.rain).toBe(1)
    expect(night.sun.strength).toBe(0)
    expect(night.lamps).toBe(1)
    for (const part of ["high", "low"] as const) {
      const sky = brightness(night.pane[part])
      expect(sky, part).toBeLessThan(brightness(clear.pane[part]))
      expect(sky, part).toBeLessThan(0.3 * brightness(day.pane[part]))
    }
    expect(brightness(night.outside)).toBeLessThan(brightness(clear.outside))
    for (const part of ["key", "sky", "glow"] as const) {
      expect(night[part].strength, part).toBeLessThan(day[part].strength)
      expect(night[part].strength, part).toBeLessThanOrEqual(
        clear[part].strength,
      )
      expect(night[part].strength, part).toBeGreaterThan(0)
    }
  })

  it("gets dark evenly in the evening", () => {
    const day = daylightAt(20.5 * 60)
    const [light, half, dark] = [0, 0.5, 1].map((night) =>
      inStorm(day, 1, DARK, 1, night),
    )
    expect(dark.glow.strength).toBeLessThan(light.glow.strength)
    expect(half.glow.strength).toBeCloseTo(
      (light.glow.strength + dark.glow.strength) / 2,
    )
    expect(half.pane.low.r).toBeCloseTo(
      (light.pane.low.r + dark.pane.low.r) / 2,
    )
  })

  it("never has the light of a flash jump across the floor", () => {
    // The whole storm, until it is over
    const minutes = CONFIG.storm.over - CONFIG.startMinute
    const steps = (minutes * CONFIG.stepsPerDay) / (24 * 60)
    const shifts = Array.from({ length: steps }, (_, step) =>
      inStorm(daylightAt(minuteOfDayAt(step)), stormStrengthAt(step), DARK),
    ).map(({ shift }) => shift)
    const moves = shifts
      .slice(1)
      .map(({ x, z }, i) => Math.hypot(x - shifts[i].x, z - shifts[i].z))
    // Over a whole flash it moves by less than a tenth of a tile.
    expect(Math.max(...moves) * 2 * CONFIG.stepsPerSecond).toBeLessThan(0.1)
  })
})

describe("the light in rain", () => {
  const NONE = { room: 0, sky: 0 }
  const NOON = 12 * 60
  const NIGHT = 23 * 60
  const both = ({ high, low }: { high: Color; low: Color }) =>
    brightness(high) + brightness(low)

  const rounded = (light: ReturnType<typeof inRain>) =>
    JSON.stringify(light, (_, value: unknown) =>
      typeof value === "number" ? value.toFixed(6) : value,
    )

  it("is that of the same cloudy day, a little darker, and wet", () => {
    const dry = daylightAt(NOON, 1)
    const wet = inRain(dry, 0.85, NONE)
    expect(wet.rain).toBe(0.85)
    expect(both(wet.pane)).toBeLessThan(both(dry.pane))
    expect(both(wet.pane)).toBeGreaterThan(0.6 * both(dry.pane))
    expect(both(wet.pane)).toBeGreaterThan(2 * both(inStorm(dry, 1, NONE).pane))
    expect(wet.lamps).toBeGreaterThan(dry.lamps)
    for (const part of ["key", "sky"] as const)
      expect(wet[part].strength).toBeGreaterThan(0.7 * dry[part].strength)
    expect(inRain(dry, 0, NONE)).toEqual(dry)
  })

  it("is as in a storm at night, and with lightning too", () => {
    const night = daylightAt(NIGHT)
    for (const lit of [0, 1])
      for (const flash of [NONE, { room: 1, sky: 1 }])
        expect(rounded(inRain(night, 0.7, flash, lit))).toEqual(
          rounded(inStorm(night, 0.7, flash, lit, 1)),
        )
  })

  it("puts no lamp on that has no power", () => {
    expect(inRain(litBy(daylightAt(NOON), 0), 1, NONE, 0).lamps).toBe(0)
  })
})
