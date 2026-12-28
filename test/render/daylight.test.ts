import { describe, expect, it } from "vitest"
import { Color } from "three"
import { daylightAt } from "@/src/render/daylight"
import { HOURS } from "@/src/shared/sim/hours"

const HOUR = 60
/** 5:32 AM, when the game starts. */
const START = 5 * HOUR + 32
const NOON = 12.5 * HOUR
const NIGHT = 23.5 * HOUR

const everyMinute = Array.from({ length: 24 * HOUR }, (_, minute) => minute)

const hsl = (color: Color) => color.getHSL({ h: 0, s: 0, l: 0 })
const isBlue = ({ r, b }: Color) => b > r * 1.15
const brightness = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b

describe("the light of the day", () => {
  it("is never sunny, but as hazy as outside", () => {
    for (let minute = HOURS.dawn; minute <= HOURS.night; minute += 1)
      expect(daylightAt(minute).sun.strength, `${minute}`).toBe(0)
  })

  it("is as light as it gets all day long, and night at the hours of all", () => {
    const { day, dims, night, lightens, dusk, dawn } = HOURS
    const sky = (minute: number) => daylightAt(minute).pane
    expect(sky((day + dims) / 2)).toEqual(sky(day))
    expect(sky(dims)).toEqual(sky(day))
    expect(sky(dims + 30)).not.toEqual(sky(day))
    expect(sky(lightens)).toEqual(sky(night))
    expect(sky(NIGHT)).toEqual(sky(night))
    expect(sky(lightens + 30)).not.toEqual(sky(night))
    expect([night, lightens, 0].map((at) => daylightAt(at).night)).toEqual([
      ...[1, 1, 1],
    ])
    for (const at of [dawn, day, dims, dusk])
      expect(daylightAt(at).night).toBe(0)
  })

  it("is far brighter at midday than at night, with the lamps low", () => {
    const [noon, night] = [NOON, NIGHT].map(daylightAt)
    expect(noon.lamps).toBeLessThan(0.5)
    expect(noon.sky.strength).toBeGreaterThan(night.sky.strength * 2)
  })

  it("is lamps and blue moonlight at night, and not black", () => {
    const { lamps, sun, sky } = daylightAt(NIGHT)
    expect(lamps).toBeGreaterThan(0.9)
    expect(isBlue(sun.color)).toBe(true)
    expect(sun.strength).toBeGreaterThan(0.1)
    expect(sky.strength).toBeGreaterThan(0.1)
    expect(sky.strength).toBeLessThan(daylightAt(NOON).sky.strength)
  })

  it("comes in through the windows of both walls, all day", () => {
    for (const minute of everyMinute) {
      const { x, z } = daylightAt(minute).shift
      expect(Math.min(x, z), `${minute}`).toBeGreaterThan(0.2)
      expect(Math.hypot(x, z), `${minute}`).toBeLessThan(3)
    }
  })

  it("never jumps, at midnight either", () => {
    const strengthsAt = (minute: number) => {
      const { sun, key, sky, glow, lamps } = daylightAt(minute)
      return [sun, key, sky, glow].map(({ strength }) => strength).concat(lamps)
    }
    const days = everyMinute.map(strengthsAt)
    const most = days[0].map((_, index) =>
      Math.max(...days.map((strengths) => strengths[index])),
    )
    for (const minute of everyMinute) {
      const next = strengthsAt((minute + 1) % (24 * HOUR))
      strengthsAt(minute).forEach((strength, index) => {
        expect(
          Math.abs(next[index] - strength) / most[index],
          `${minute}`,
        ).toBeLessThan(0.025)
      })
    }
  })

  it("leaves what is around the rooms dark, in another colour by the hour", () => {
    for (const minute of everyMinute) {
      const { outside } = daylightAt(minute)
      expect(brightness(outside), `${minute}`).toBeLessThan(0.16)
    }
    const [dawn, noon, night] = [START, NOON, NIGHT].map(
      (minute) => daylightAt(minute).outside,
    )
    expect(brightness(noon)).toBeGreaterThan(brightness(night) * 2)
    expect(hsl(dawn).h).not.toBeCloseTo(hsl(noon).h, 1)
  })

  it("is worked out between whole minutes, too", () => {
    const [a, b, c] = [420, 420.5, 421].map(
      (minute) => daylightAt(minute).sky.strength,
    )
    expect(b).toBeCloseTo((a + c) / 2, 5)
    expect(a).not.toBe(c)
  })
})
