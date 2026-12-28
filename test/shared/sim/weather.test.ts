import { describe, expect, it } from "vitest"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import {
  asked,
  dayAt,
  firstWeather,
  isWeather,
  rainBetween,
  spellsOn,
  strikesAbout,
  withBrought,
  weatherAt,
  type Spell,
  type Weather,
} from "@/src/shared/sim/weather"

const HOUR = 60
const SEEDS = Array.from({ length: 30 }, (_, seed) => seed * 7919)
const DAYS = Array.from({ length: 64 }, (_, day) => day)
const all = SEEDS.flatMap((seed) =>
  DAYS.flatMap((day) =>
    spellsOn({ seed }, day).map((spell) => ({ seed, day, spell })),
  ),
)
const strengthAt = (weather: Weather, now: number) =>
  weatherAt(weather, now).strength

const RAIN: Spell = {
  ...{ is: "rain", from: 12 * HOUR, full: 13 * HOUR },
  ...{ clearsFrom: 18 * HOUR, over: 19 * HOUR, strength: 0.8, seed: 1 },
}

describe("the weather that a game draws", () => {
  it("is the same for the same seed, and another for others", () => {
    const of = (seed: number) => DAYS.map((day) => spellsOn({ seed }, day))
    expect(of(5)).toEqual(of(5))
    expect(of(5)).not.toEqual(of(6))
  })

  it("never runs out, and has some three wet days in eight", () => {
    for (const from of [0, 8, 800, 80_000])
      for (const seed of SEEDS) {
        const wet = DAYS.slice(0, 8).filter(
          (day) => spellsOn({ seed }, from + day).length > 0,
        )
        expect(wet).toHaveLength(3)
      }
  })

  it("has short rain and long, and a thunderstorm among them now and then", () => {
    const lasts = all.map(({ spell: { from, over } }) => over - from)
    expect(Math.min(...lasts)).toBeLessThan(4 * HOUR)
    expect(Math.max(...lasts)).toBeGreaterThan(9 * HOUR)
    const thunder = all.filter(({ spell }) => spell.is === "thunderstorm")
    expect(thunder).toHaveLength(all.length / 3)
  })

  it("comes and goes within one day of the inn, as hard as it gets in between", () => {
    for (const { day, spell } of all) {
      const { from, full, clearsFrom, over, strength } = spell
      expect(from).toBeLessThan(full)
      expect(full).toBeLessThan(clearsFrom)
      expect(clearsFrom).toBeLessThan(over)
      expect([dayAt(from), dayAt(over - 1)]).toEqual([day, day])
      expect(strength).toBeGreaterThan(0.4)
      expect(strength).toBeLessThanOrEqual(1)
    }
  })
})

describe("how it is at a moment", () => {
  const weather: Weather = { seed: 1, first: { day: 0, spells: [RAIN] } }

  it("says what it is, how hard, and since and until when", () => {
    const { from, over, strength } = RAIN
    const now = weatherAt(weather, 15 * HOUR)
    expect(now).toEqual({ is: "rain", strength, since: from, until: over })
    for (const minute of [from - 1, from, over, over + 1])
      expect(weatherAt(weather, minute)).toEqual({ is: "dry", strength: 0 })
  })

  it("gets harder and weaker without a leap", () => {
    for (let minute = RAIN.from; minute < RAIN.over; minute += 1)
      expect(
        Math.abs(strengthAt(weather, minute + 1) - strengthAt(weather, minute)),
      ).toBeLessThan(0.03)
    const [some, more] = [RAIN.from + 15, RAIN.from + 30]
    expect(strengthAt(weather, some)).toBeGreaterThan(0)
    expect(strengthAt(weather, more)).toBeGreaterThan(strengthAt(weather, some))
  })
})

describe("the first days", () => {
  it("have only the spells that are given, and the rest is drawn", () => {
    const seed = 3
    const weather = firstWeather(seed, 2, [])
    for (const day of [0, 1, 2]) expect(spellsOn(weather, day)).toEqual([])
    for (const day of DAYS.slice(3))
      expect(spellsOn(weather, day)).toEqual(spellsOn({ seed }, day))
  })
})

describe("what is asked for", () => {
  const since = 2 * MINUTES_PER_DAY + 15 * HOUR
  const moments = [0, 1, 20 * HOUR, 5 * MINUTES_PER_DAY + 3]

  it("is so from then on, for good, and as hard as ever", () => {
    for (const what of ["rain", "thunderstorm"] as const)
      for (const later of moments) {
        const { is, strength } = weatherAt(asked(1, what, since), since + later)
        expect(is).toBe(what)
        expect(strength).toBeGreaterThan(0.7)
      }
    for (const later of moments)
      expect(strengthAt(asked(1, "dry", since), since + later)).toBe(0)
  })

  it("is nothing before", () => {
    expect(strengthAt(asked(1, "rain", since), since - HOUR)).toBe(0)
  })
})

describe("lightning", () => {
  it("strikes again and again in a thunderstorm, and in no other rain", () => {
    for (const { seed, spell } of all.slice(0, 60)) {
      const strikes = strikesAbout({ seed }, (spell.full + spell.over) / 2)
      if (spell.is === "rain") expect(strikes).toEqual([])
      else expect(strikes.length).toBeGreaterThan(5)
    }
  })

  it("goes on as long as a storm that was asked for", () => {
    const weather = asked(1, "thunderstorm", 0)
    for (const now of [6 * HOUR, 12 * HOUR, 40 * HOUR])
      expect(strikesAbout(weather, now).length).toBeGreaterThan(20)
  })
})

describe("weather from a friend's window", () => {
  const given = (spell: object) => ({
    seed: 1,
    first: { day: 0, spells: [{ ...RAIN, ...spell }] },
  })

  it("is taken as it is made", () => {
    for (const weather of [
      ...[{ seed: 4 }, firstWeather(4, 2, [RAIN]), given({})],
      ...[asked(1, "dry", 0), asked(1, "thunderstorm", 900)],
    ])
      expect(isWeather(JSON.parse(JSON.stringify(weather)))).toBe(true)
  })

  it("is refused if any of it is wrong", () => {
    for (const wrong of [
      ...[null, {}, { seed: -1 }, { seed: 0.5 }, { seed: 1, fog: true }],
      ...[given({ is: "frogs" }), given({ strength: 2 })],
      ...[given({ strength: NaN }), given({ strength: 0 })],
      ...[given({ full: RAIN.from }), given({ over: RAIN.clearsFrom })],
      // Longer than a day, which would be thunder without an end
      given({ over: 40 * HOUR }),
      { seed: 1, always: { what: "frogs", since: 0 } },
      { seed: 1, always: { what: "rain", since: -1 } },
    ])
      expect(isWeather(wrong), JSON.stringify(wrong)).toBe(false)
  })
})

describe("weather that something has brought", () => {
  const day = 5
  const spell: Spell = {
    ...{ is: "rain", from: day * MINUTES_PER_DAY + 7 * HOUR },
    ...{ full: day * MINUTES_PER_DAY + 8 * HOUR, strength: 1, seed: 3 },
    ...{ clearsFrom: day * MINUTES_PER_DAY + 17 * HOUR },
    over: day * MINUTES_PER_DAY + 18 * HOUR,
  }

  it("is that of its day, whatever was drawn or asked for, and of no other", () => {
    for (const weather of [{ seed: 5 }, asked(5, "dry", 0)]) {
      const brought = withBrought(weather, spell)
      expect(spellsOn(brought, day)).toEqual([spell])
      expect(spellsOn(brought, day + 1)).toEqual(spellsOn(weather, day + 1))
      expect(isWeather(brought)).toBe(true)
    }
  })

  it("makes way for the next that is brought", () => {
    const later = { ...spell, seed: 4 }
    const twice = withBrought(withBrought({ seed: 5 }, spell), later)
    expect(spellsOn(twice, day)).toEqual([later])
  })

  it("isn't taken from a friend's window if it is wrong", () => {
    const wrong = { ...spell, over: spell.from }
    expect(isWeather({ seed: 5, brought: wrong })).toBe(false)
  })
})

describe("how much has fallen", () => {
  /** The same minute by minute, as it is seen to rain. */
  const seenFalling = (weather: Weather, from: number, to: number) => {
    let sum = 0
    for (let now = from; now < to; now += 1)
      sum += strengthAt(weather, now + 0.5)
    return sum
  }
  const drawn: Weather = { seed: 5 }
  const START = 4 * HOUR
  const DAY = MINUTES_PER_DAY

  it("is as hard as it rained, for as long as it did", () => {
    const stretches = [
      [START, START + 3 * DAY],
      // From the middle of one into the middle of another
      [START + 0.5 * DAY, START + 8.6 * DAY],
    ]
    for (const weather of [
      drawn,
      asked(5, "rain", 90),
      firstWeather(5, 1, [RAIN]),
    ])
      for (const [from, to] of stretches) {
        const sum = seenFalling(weather, from, to)
        expect(sum).toBeGreaterThan(0)
        expect(Math.abs(rainBetween(weather, from, to) - sum)).toBeLessThan(1)
      }
  })

  it("is counted on from any time within a spell", () => {
    const weather = firstWeather(5, 1, [RAIN])
    const { from, full, clearsFrom, over } = RAIN
    const all = rainBetween(weather, from, over)
    for (const now of [(from + full) / 2, full, clearsFrom, over - 5]) {
      const before = rainBetween(weather, from, now)
      expect(before).toBeCloseTo(seenFalling(weather, from, now), 1)
      expect(before + rainBetween(weather, now, over)).toBeCloseTo(all, 6)
    }
  })

  it("is nothing while it is dry, nor between a time and one before it", () => {
    expect(rainBetween(asked(5, "dry", 0), 0, 5 * DAY)).toBe(0)
    expect(rainBetween(drawn, 3 * DAY, DAY)).toBe(0)
    const [{ spell }] = all
    expect(rainBetween({ seed: all[0].seed }, spell.over, spell.over)).toBe(0)
  })
})
