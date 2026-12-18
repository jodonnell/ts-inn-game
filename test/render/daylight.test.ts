import { describe, expect, it } from "vitest"
import { Color } from "three"
import { daylightAt } from "@/src/render/daylight"

const HOUR = 60
/** 5:32 AM, when the game starts. */
const START = 5 * HOUR + 32
const NOON = 12.5 * HOUR
const NIGHT = 23.5 * HOUR

const everyMinute = Array.from({ length: 24 * HOUR }, (_, minute) => minute)

const hsl = (color: Color) => color.getHSL({ h: 0, s: 0, l: 0 })
const isBlue = ({ r, b }: Color) => b > r * 1.15
const isWarm = ({ r, b }: Color) => r > b * 1.15
const brightness = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b

describe("the light of the day", () => {
  it("is lamplight against a cold blue dawn as the game starts", () => {
    const { lamps, sun, glow, pane } = daylightAt(START)
    expect(lamps).toBeGreaterThan(0.9)
    expect(sun.strength).toBeLessThan(0.1)
    expect(glow.strength).toBeGreaterThan(0)
    expect(isBlue(glow.color)).toBe(true)
    expect(isBlue(pane.high)).toBe(true)
  })

  it("is sun at midday, with the lamps low", () => {
    const { lamps, sun } = daylightAt(NOON)
    expect(sun.strength).toBeGreaterThan(daylightAt(START).sun.strength + 1)
    expect(isBlue(sun.color)).toBe(false)
    expect(lamps).toBeLessThan(0.5)
  })

  it("is far brighter at midday than at night, with the lamps as good as off", () => {
    const [noon, night] = [NOON, NIGHT].map(daylightAt)
    expect(noon.lamps).toBeLessThan(0.1)
    expect(noon.sky.strength).toBeGreaterThan(night.sky.strength * 2)
    expect(brightness(noon.outside)).toBeGreaterThan(
      brightness(night.outside) * 4,
    )
  })

  it("is golden before the evening", () => {
    const { sun } = daylightAt(18 * HOUR)
    expect(isWarm(sun.color)).toBe(true)
    expect(sun.strength).toBeGreaterThan(0.5)
  })

  it("is lamps and blue moonlight at night, and not black", () => {
    const { lamps, sun, sky } = daylightAt(NIGHT)
    expect(lamps).toBeGreaterThan(0.9)
    expect(isBlue(sun.color)).toBe(true)
    expect(sun.strength).toBeGreaterThan(0.1)
    expect(sun.strength).toBeLessThan(daylightAt(NOON).sun.strength)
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

  it("lies longest across the floor early and late", () => {
    const lengthAt = (hour: number) => {
      const { x, z } = daylightAt(hour * HOUR).shift
      return Math.hypot(x, z)
    }
    expect(lengthAt(7)).toBeGreaterThan(lengthAt(12.5) * 1.3)
    expect(lengthAt(18.5)).toBeGreaterThan(lengthAt(12.5) * 1.3)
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

  it("has the sun and the moon change places only while neither shines", () => {
    let changes = 0
    for (const minute of everyMinute) {
      const [now, next] = [minute, (minute + 1) % (24 * HOUR)].map(daylightAt)
      const moved = Math.hypot(
        next.shift.x - now.shift.x,
        next.shift.z - now.shift.z,
      )
      if (moved < 0.05) continue
      changes += 1
      expect(now.sun.strength + next.sun.strength, `${minute}`).toBeLessThan(
        0.15,
      )
    }
    expect(changes).toBe(2)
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
      (minute) => daylightAt(minute).sun.strength,
    )
    expect(b).toBeCloseTo((a + c) / 2, 5)
    expect(a).not.toBe(c)
  })
})
