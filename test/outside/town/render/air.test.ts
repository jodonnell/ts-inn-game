import { expect, it } from "vitest"
import { airAt, thunderBetween } from "@/src/outside/town/render/air"
import {
  asked,
  spellsOn,
  STEPS_PER_MINUTE,
  strikesAbout,
  weatherAt,
} from "@/src/shared/sim/weather"
import { bringsSurge } from "@/src/shared/sim/surge"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"

/* What of the weather is seen and heard in the street. */

const storm = asked(5, "thunderstorm", 600)
const [spell] = spellsOn(storm, 0)
const strikes = strikesAbout(storm, spell.from)
const [strike] = strikes
const timeOf = (step: number) => step / STEPS_PER_MINUTE

it("rains in the street as hard as it does anywhere", () => {
  for (const later of [0, 60, 400]) {
    const now = spell.from + later
    expect(airAt(storm, now, false).rain).toBe(weatherAt(storm, now).strength)
  }
  expect(airAt(asked(5, "dry", 0), 700, false)).toEqual({ rain: 0, flash: 0 })
})

it("shows a surge in any weather", () => {
  for (const what of ["dry", "rain"] as const) {
    const weather = bringsSurge(asked(5, what, 600), 700)
    const surgeAt = (now: number) => airAt(weather, now, true).surge ?? 0
    expect(surgeAt(700 + 10)).toBeGreaterThan(surgeAt(700 - 10))
    expect(surgeAt(700 - 10)).toBeGreaterThan(0)
    expect(surgeAt(900)).toBe(0)
  }
})

it("is dry where a game has no weather", () => {
  expect(airAt(undefined, 700, false)).toEqual({ rain: 0, flash: 0 })
})

it("lightens as lightning strikes, and less so for who wants it calm", () => {
  const brightest = (isCalm: boolean) =>
    Math.max(
      ...Array.from(
        { length: 2 * STEPS_PER_SECOND },
        (_, i) => airAt(storm, timeOf(strike.step + i), isCalm).flash,
      ),
    )
  expect(airAt(storm, timeOf(strike.step - 1), false).flash).toBe(0)
  expect(brightest(false)).toBeGreaterThan(0.3)
  expect(brightest(true)).toBeLessThan(brightest(false))
  expect(brightest(true)).toBeGreaterThan(0)
})

it("thunders once for each strike, after its flash", () => {
  const all: number[] = []
  const last = strikes[4].step + strikes[4].thunderAfter
  for (let step = strike.step; step < last; step += 1)
    all.push(...thunderBetween(storm, timeOf(step), timeOf(step + 1)))
  expect(all).toHaveLength(5)
  for (const nearness of all) {
    expect(nearness).toBeGreaterThanOrEqual(0)
    expect(nearness).toBeLessThanOrEqual(1)
  }
  expect(
    thunderBetween(storm, timeOf(strike.step - 1), timeOf(strike.step)),
  ).toEqual([])
})

it("has the lightning that it is told of in place of that of the storm", () => {
  const own = { step: strike.step - 3 * STEPS_PER_SECOND, thunderAfter: 0 }
  const [before, at] = [timeOf(own.step - 1), timeOf(own.step + 1)]
  expect(airAt(storm, at, false).flash).toBe(0)
  expect(airAt(storm, at, false, [own]).flash).toBeGreaterThan(0)
  expect(thunderBetween(storm, before, at)).toEqual([])
  expect(thunderBetween(storm, before, at, [own])).toEqual([1])
  const then = timeOf(strike.step + 1)
  expect(airAt(storm, then, false, []).flash).toBe(0)
})

it("has no thunder left over from a time that nobody was there", () => {
  const [from, to] = [spell.from, spell.from + 600]
  expect(thunderBetween(storm, from, to)).toEqual([])
})
