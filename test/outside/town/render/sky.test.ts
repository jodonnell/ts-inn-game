import { expect, it } from "vitest"
import { skyAt } from "@/src/outside/town/render/sky"
import { HOURS } from "@/src/shared/sim/hours"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"

const HOUR = 60
const at = (hour: number) => skyAt(hour * HOUR)
const nightOut = skyAt(HOURS.night)
/** What the sky and the sun or moon give together. */
const allLight = ({ light, moonlight }: ReturnType<typeof skyAt>) =>
  light + moonlight
/** How bright a colour is, from 0 to 1. */
const brightOf = ({ r, g, b }: Readonly<{ r: number; g: number; b: number }>) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b

it("is the same night from when it is dark until it dawns", () => {
  for (const hour of [21, 23.5, 24, 25.9])
    expect(skyAt(hour * HOUR)).toEqual(nightOut)
  // Whether past midnight one counts on or anew
  expect(at(1)).toEqual(at(25))
  // As it has always been
  expect(nightOut).toMatchObject({ light: 1.15, moonlight: 1.5, mist: 1 })
  expect(nightOut.sky.getHex()).toBe(0x8a9cdc)
  expect(nightOut.haze.getHex()).toBe(0x1b2a58)
})

/** A little after it begins to get light, and when it is dawn */
const [EARLY, DAWN] = [26 * 60 + 55, HOURS.dawn + MINUTES_PER_DAY]
it("dawns a little at first, and more from then on", () => {
  const lighterAt = (minute: number) => skyAt(minute).light - nightOut.light
  const early = lighterAt(EARLY)
  expect(early).toBeGreaterThan(0)
  expect(early).toBeLessThan(lighterAt((EARLY + DAWN) / 2))
})

it("is far lighter by day than at night, all day long", () => {
  for (const hour of [10, 12, 14]) {
    expect(brightOf(at(hour).haze)).toBeGreaterThan(4 * brightOf(nightOut.haze))
    expect(at(hour).light).toBeGreaterThan(1.5 * nightOut.light)
  }
})

it("is exposed longer by day, as a picture is where paint may not get so bright that it glows", () => {
  expect(nightOut.exposure).toBe(1)
  for (const hour of [10, 12, 14])
    expect(at(hour).exposure).toBeGreaterThan(1.3)
})

it("is sunny by day: much of the light is from one side, with shadows that one sees", () => {
  for (const hour of [10, 12, 14]) {
    const { light, moonlight, mist, shadows } = at(hour)
    expect(moonlight).toBeGreaterThan(light)
    expect(shadows).toBeGreaterThan(0.7)
    expect(mist).toBeLessThan(nightOut.mist)
  }
})

it("has all that shines be as bright as ever at night, and weaker by day, but never gone", () => {
  const { lamps, glow, shadows } = nightOut
  expect([lamps, glow, shadows]).toEqual([1, 1, 1])
  for (const hour of [10, 12, 14]) {
    const now = at(hour)
    expect(now.lamps).toBeLessThan(0.6)
    expect(now.lamps).toBeGreaterThan(0.2)
    // What is lit up pales before what lights up by itself.
    expect(now.glow).toBeLessThan(0.9)
    expect(now.glow).toBeGreaterThan(now.lamps)
  }
})

it("has water that is no lamp by day: darker than the haze over it", () => {
  // At night it is as it has always been, with less blue than there is in the sky.
  const { r, g, b } = nightOut.haze
  expect(nightOut.mirrored).toEqual(nightOut.haze)
  expect(nightOut.gap.r).toBeCloseTo(r * 1.9)
  expect(nightOut.gap.g).toBeCloseTo(g * 1.3)
  expect(nightOut.gap.b).toBeCloseTo(b * 0.6)
  const { mirrored, gap, haze } = at(12)
  for (const each of [mirrored, gap])
    expect(brightOf(each)).toBeLessThan(brightOf(haze) / 1.5)
  // And grey, not yellow
  expect(gap.b).toBeGreaterThan(gap.r / 1.5)
})

it("gets lighter from six on and darker all evening, with no leaps in between", () => {
  const every = 5
  const all = Array.from({ length: MINUTES_PER_DAY / every + 1 }, (_, i) =>
    skyAt(i * every),
  )
  all.slice(1).forEach((next, i) => {
    const last = all[i]
    const when = `at ${(i * every) / HOUR}`
    expect(Math.abs(allLight(next) - allLight(last)), when).toBeLessThan(0.15)
    expect(
      Math.abs(brightOf(next.haze) - brightOf(last.haze)),
      when,
    ).toBeLessThan(0.05)
  })
  for (const [from, to] of [
    [6, 7],
    [7, 8],
  ])
    expect(brightOf(at(to).haze)).toBeGreaterThan(brightOf(at(from).haze))
  for (const [from, to] of [
    [18, 19],
    [19, 20],
  ])
    expect(brightOf(at(to).haze)).toBeLessThan(brightOf(at(from).haze))
})

it("is night and day at the hours that all go by", () => {
  const { lightens, night } = HOURS
  expect(skyAt(lightens)).toEqual(skyAt(night))
  expect(skyAt(lightens + 30)).not.toEqual(skyAt(night))
})
