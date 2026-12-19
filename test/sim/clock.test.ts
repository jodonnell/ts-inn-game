import { describe, expect, it } from "vitest"
import { clockAt, minuteOfDayAt, playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { createGameWorld } from "@/src/old/ecs/world"
import {
  createGameTimeState,
  createTimeSystem,
} from "@/src/old/ecs/systems/time"
import {
  createNightOverlaySystem,
  type NightOverlayLike,
} from "@/src/old/render/nightOverlay"
import {
  createTimeDisplaySystem,
  type TimeDisplayLike,
} from "@/src/old/render/timeDisplay"

/** 15 minutes of 20 steps a second. */
const DAY = 18000
/** Midnight is 18 hours and 28 minutes after the start. */
const MIDNIGHT = ((18 * 60 + 28) * DAY) / (24 * 60)

const timeAt = (step: number) => {
  const { hour, minute } = clockAt(step)
  return `${hour}:${minute}`
}
const dateAt = (step: number) => {
  const { weekday, season, day } = clockAt(step)
  return `${weekday} ${season} ${day}`
}

describe("the clock", () => {
  it("starts at 5:32 on Friday, Spring 13", () => {
    expect(clockAt(0)).toMatchObject({
      hour: 5,
      minute: 32,
      weekday: "friday",
      season: "spring",
      day: 13,
    })
  })

  it("goes through a day in 15 minutes, showing only whole minutes gone by", () => {
    // 12.5 steps a minute
    expect([12, 13, 24, 25].map(timeAt)).toEqual([
      "5:32",
      "5:33",
      "5:33",
      "5:34",
    ])
    expect(timeAt(DAY / 2)).toBe("17:32")
    expect(timeAt(DAY)).toBe("5:32")
  })

  it("starts the next day at midnight", () => {
    expect(MIDNIGHT).toBe(13850)
    expect(timeAt(MIDNIGHT - 1)).toBe("23:59")
    expect(dateAt(MIDNIGHT - 1)).toBe("friday spring 13")
    expect(timeAt(MIDNIGHT)).toBe("0:0")
    expect(dateAt(MIDNIGHT)).toBe("saturday spring 14")
  })

  it("goes through the days of the week", () => {
    const days = Array.from({ length: 8 }, (_, i) => clockAt(i * DAY).weekday)
    expect(days).toEqual([
      ...["friday", "saturday", "sunday", "monday", "tuesday"],
      ...["wednesday", "thursday", "friday"],
    ])
  })

  it("has seasons of 31 days, and spring again after winter", () => {
    const lastOfSpring = 18 * DAY
    expect(dateAt(lastOfSpring)).toBe("tuesday spring 31")
    const dates = [1, 32, 63, 94].map((days) =>
      dateAt(lastOfSpring + days * DAY),
    )
    expect(dates).toEqual([
      "wednesday summer 1",
      "saturday fall 1",
      "tuesday winter 1",
      "friday spring 1",
    ])
  })

  it("has its start and the length of days and seasons in the config", () => {
    const config = {
      ...CONFIG,
      ...{ stepsPerDay: 1440, daysPerSeason: 10 },
      ...{ startMinute: 23 * 60, startDay: 10 },
    }
    expect(clockAt(59, config)).toMatchObject({
      ...{ hour: 23, minute: 59 },
      ...{ season: "spring", day: 10 },
    })
    expect(clockAt(60, config)).toMatchObject({
      ...{ hour: 0, minute: 0 },
      ...{ season: "summer", day: 1 },
    })
  })

  it("says how far into the night it is, fading for an hour at each end", () => {
    const config = { ...CONFIG, stepsPerDay: 1440, startMinute: 0 }
    const nightAt = (hour: number, minute = 0) =>
      clockAt(hour * 60 + minute, config).night
    expect([nightAt(20), nightAt(20, 30), nightAt(21)]).toEqual([0, 0.5, 1])
    expect([nightAt(0), nightAt(4)]).toEqual([1, 1])
    expect([nightAt(4, 30), nightAt(5), nightAt(12)]).toEqual([0.5, 0, 0])
    expect(nightAt(24)).toBe(1)
  })

  it("has the hours of the night and its fading in the config", () => {
    const config = {
      ...CONFIG,
      ...{ stepsPerDay: 1440, startMinute: 0 },
      ...{ nightStart: 60, nightEnd: 180, nightFade: 10 },
    }
    const nights = [60, 65, 70, 170, 175, 180].map(
      (step) => clockAt(step, config).night,
    )
    expect(nights).toEqual([0, 0.5, 1, 1, 0.5, 0])
  })
})

/*
 * Both clocks from the start of the game to the second day of the next season,
 * with the old one at its 60 steps a second. This goes when the old game does
 * (5.1).
 */
it("shows the same times, dates and darkness as the old game", () => {
  const world = createGameWorld()
  const time = createGameTimeState()
  const display = { text: "" } as TimeDisplayLike
  const overlay = { alpha: 0 } as NightOverlayLike
  const stepTime = createTimeSystem(time)
  const showTime = createTimeDisplaySystem(time, {
    display,
    createDisplay: () => display,
    addDisplay: () => {},
  })
  const showNight = createNightOverlaySystem(time, {
    overlay,
    createOverlay: () => overlay,
    addOverlay: () => {},
  })

  const capital = (word: string) => word[0].toUpperCase() + word.slice(1)
  const twoDigits = (number: number) => String(number).padStart(2, "0")
  const textAt = (step: number) => {
    const { hour, minute, weekday, season, day } = clockAt(step)
    const date = `${capital(weekday)}, ${capital(season)} ${day}`
    return `${date} ${twoDigits(hour)}:${twoDigits(minute)}`
  }

  const texts = { old: [] as string[], new: [] as string[] }
  const times = { old: [] as number[], new: [] as number[] }
  // Half a minute past one, as they can differ for a moment as a minute starts.
  const steps = 20 * DAY + 6
  let nightGap = 0
  for (let step = 0; step <= steps; step += 1) {
    if (step > 0) {
      for (let frame = 0; frame < 3; frame += 1) stepTime(world, 1 / 60)
    }
    showTime(world, 0)
    showNight(world, 0)
    const now = { old: display.text, new: textAt(step) }
    for (const game of ["old", "new"] as const) {
      if (now[game] === texts[game].at(-1)) continue
      texts[game].push(now[game])
      times[game].push(step)
    }
    const gap = Math.abs(clockAt(step).night * 0.6 - overlay.alpha)
    nightGap = Math.max(nightGap, gap)
  }
  expect(texts.new).toEqual(texts.old)
  expect(texts.new[0]).toBe("Friday, Spring 13 05:32")
  expect(texts.new).toContain("Tuesday, Spring 31 23:59")
  expect(texts.new).toContain("Wednesday, Summer 1 00:00")
  // Adding up fractions, the old clock can be a moment late or early.
  const gaps = times.new.map((at, index) => Math.abs(at - times.old[index]))
  expect(Math.max(...gaps)).toBeLessThanOrEqual(1)
  expect(nightGap).toBeLessThan(0.001)
})

describe("minuteOfDayAt", () => {
  it("is the time of day, part of a minute too", () => {
    expect(minuteOfDayAt(0)).toBe(5 * 60 + 32)
    // 12.5 steps to a minute
    expect(minuteOfDayAt(25)).toBe(5 * 60 + 34)
    expect(minuteOfDayAt(0.5)).toBeCloseTo(5 * 60 + 32.04)
  })

  it("starts again at midnight", () => {
    const { stepsPerDay, startMinute } = CONFIG
    const toMidnight = ((24 * 60 - startMinute) * stepsPerDay) / (24 * 60)
    expect(minuteOfDayAt(toMidnight)).toBeCloseTo(0)
    expect(minuteOfDayAt(toMidnight + 25)).toBeCloseTo(2)
    expect(minuteOfDayAt(stepsPerDay * 3)).toBeCloseTo(startMinute)
  })
})

describe("playStepAt", () => {
  it("counts the steps since play began, and a part of one", () => {
    expect(playStepAt({ step: 130, playFrom: 100 })).toBe(30)
    expect(playStepAt({ step: 130, playFrom: 100 }, 0.5)).toBe(30.5)
  })

  it("stands still during the opening scene", () => {
    expect(playStepAt({ step: 130, playFrom: null })).toBe(0)
    expect(playStepAt({ step: 130, playFrom: null }, 0.5)).toBe(0)
  })
})
