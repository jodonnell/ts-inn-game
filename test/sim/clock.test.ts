import { describe, expect, it } from "vitest"
import {
  clockAt,
  dayOf,
  minuteOfDayAt,
  minutesAt,
  minutesIntoDay,
  timeAfter,
  timeOf,
  todayOf,
} from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"

/** 15 minutes of 20 steps a second. */
const DAY = 18000
/** Midnight is 18 hours after the start. */
const MIDNIGHT = (18 * DAY) / 24

const timeAt = (step: number) => {
  const { hour, minute } = clockAt(step)
  return `${hour}:${minute}`
}
const dateAt = (step: number) => {
  const { weekday, season, day } = clockAt(step)
  return `${weekday} ${season} ${day}`
}

describe("the clock", () => {
  it("starts at 6:00 on Friday, Spring 13", () => {
    expect(clockAt(0)).toMatchObject({
      hour: 6,
      minute: 0,
      weekday: "friday",
      season: "spring",
      day: 13,
    })
  })

  it("goes through a day in 15 minutes, showing only whole minutes gone by", () => {
    // 12.5 steps a minute
    expect([12, 13, 24, 25].map(timeAt)).toEqual(["6:0", "6:1", "6:1", "6:2"])
    expect(timeAt(DAY / 2)).toBe("18:0")
    expect(timeAt(DAY)).toBe("6:0")
  })

  it("starts the next day at midnight", () => {
    expect(MIDNIGHT).toBe(13500)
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

it("shows every minute as it begins, from the first day into summer", () => {
  const days = [
    ...["friday spring 13", "saturday spring 14", "sunday spring 15"],
    ...["monday spring 16", "tuesday spring 17", "wednesday spring 18"],
    ...["thursday spring 19", "friday spring 20", "saturday spring 21"],
    ...["sunday spring 22", "monday spring 23", "tuesday spring 24"],
    ...["wednesday spring 25", "thursday spring 26", "friday spring 27"],
    ...["saturday spring 28", "sunday spring 29", "monday spring 30"],
    ...["tuesday spring 31", "wednesday summer 1", "thursday summer 2"],
  ]
  const textAt = (step: number) => `${dateAt(step)} ${timeAt(step)}`
  const textOf = (minutes: number) => {
    const [day, rest] = [Math.floor(minutes / 1440), minutes % 1440]
    return `${days[day]} ${Math.floor(rest / 60)}:${rest % 60}`
  }
  const start = 6 * 60
  const wrong: string[] = []
  for (let minute = 1; minute <= 20 * 1440; minute += 1) {
    // 12.5 steps to a minute
    const begins = Math.ceil(minute * 12.5)
    const shown = [textAt(begins - 1), textAt(begins)]
    const due = [textOf(start + minute - 1), textOf(start + minute)]
    if (shown.join() !== due.join()) wrong.push(`${shown}, not ${due}`)
  }
  expect(wrong).toEqual([])
})

describe("minuteOfDayAt", () => {
  it("is the time of day, part of a minute too", () => {
    expect(minuteOfDayAt(0)).toBe(6 * 60)
    // 12.5 steps to a minute
    expect(minuteOfDayAt(25)).toBe(6 * 60 + 2)
    expect(minuteOfDayAt(0.5)).toBeCloseTo(6 * 60 + 0.04)
  })

  it("starts again at midnight", () => {
    const { stepsPerDay, startMinute } = CONFIG
    const toMidnight = ((24 * 60 - startMinute) * stepsPerDay) / (24 * 60)
    expect(minuteOfDayAt(toMidnight)).toBeCloseTo(0)
    expect(minuteOfDayAt(toMidnight + 25)).toBeCloseTo(2)
    expect(minuteOfDayAt(stepsPerDay * 3)).toBeCloseTo(startMinute)
  })
})

describe("the time of a state", () => {
  const state = { step: 5 * DAY }

  it("is that of its steps of play, and a step later after one more", () => {
    expect(timeOf(state, CONFIG)).toBe(minutesAt(5 * DAY, CONFIG))
    expect(timeAfter(state, CONFIG)).toBe(minutesAt(5 * DAY + 1, CONFIG))
    expect(todayOf(state, CONFIG)).toBe(dayOf(timeOf(state, CONFIG), CONFIG))
  })

  it("goes on past midnight for those who are still up", () => {
    const midnight = 3 * 24 * 60
    expect(minutesIntoDay(midnight - 1, CONFIG)).toBe(24 * 60 - 1)
    expect(minutesIntoDay(midnight + 1, CONFIG)).toBe(24 * 60 + 1)
    expect(minutesIntoDay(midnight + CONFIG.newDay, CONFIG)).toBe(CONFIG.newDay)
  })
})
