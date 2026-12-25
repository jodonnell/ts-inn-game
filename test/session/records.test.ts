import { describe, expect, it } from "vitest"
import { recordAt, RECORDS, type Playing } from "@/src/session/records"
import { BLACKOUT } from "@/src/sim/blackout"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { gameWith, IN_LOBBY } from "../ui/inn"
import { DAY, HOUR } from "../sim/saturday"

/** The inn at so many minutes since the game's first midnight. */
const lobby = gameWith({ ann: { place: IN_LOBBY } })
const inn = (minutes: number, change: Partial<GameState> = {}): GameState => ({
  ...lobby,
  ...{ playFrom: 0, step: stepsIn(minutes - CONFIG.startMinute, CONFIG) },
  ...change,
})
/** All that is played from one minute until another, looked at every minute. */
const playedFrom = (from: number, until: number) => {
  const heard: Playing[] = []
  for (let minute = from; minute < until; minute += 1) {
    const now = recordAt(inn(minute))
    if (now && now.name !== heard.at(-1)?.name) heard.push(now)
  }
  return heard
}
/** From when players get up until they are sent to bed by the new day. */
const dayFrom = (day: number) =>
  [day * DAY + CONFIG.bedtime.wakeAt, (day + 1) * DAY + CONFIG.newDay] as const
const namesOn = (day: number) =>
  playedFrom(...dayFrom(day)).map(({ name }) => name)
/** Enough of them for every piece to have had its turn */
const LATER_DAYS = Array.from(Object.keys(RECORDS), (_, i) => i + 2)

describe("recordAt", () => {
  it("leaves the first day to its own music, and the opening scene and the night to silence", () => {
    expect(playedFrom(CONFIG.startMinute, DAY + CONFIG.newDay)).toEqual([])
    const [minute] = [2 * DAY + 13 * HOUR]
    expect(recordAt(inn(minute))).not.toBeNull()
    expect(recordAt(inn(minute, { playFrom: null }))).toBeNull()
    const [ann] = inn(minute).players
    const asleep = { players: [{ ...ann, inBed: 2 }] }
    expect(recordAt(inn(minute, asleep))).toBeNull()
  })

  it("plays three pieces by day and one at night, and the night has its own", () => {
    const days = LATER_DAYS.map(namesOn)
    for (const names of days) expect(names).toHaveLength(4)
    const byDay = new Set(days.flatMap((names) => names.slice(0, -1)))
    for (const names of days) expect(byDay).not.toContain(names.at(-1))
  })

  it("plays all of them before long", () => {
    const heard = new Set(LATER_DAYS.flatMap(namesOn))
    expect([...heard].sort()).toEqual(Object.keys(RECORDS).sort())
  })

  it("plays none again until days later", () => {
    const names = LATER_DAYS.map(namesOn)
    names.slice(3).forEach((today, i) => {
      const before = names.slice(i, i + 3).flat()
      for (const name of today) expect(before).not.toContain(name)
    })
  })

  it("leaves the morning after the first day to the children, and to the silence after them", () => {
    const heard = playedFrom(...dayFrom(1))
    expect(heard).toHaveLength(namesOn(2).length - 1)
    const noon = DAY + 12 * HOUR
    expect(playedFrom(dayFrom(1)[0], noon)).toEqual([])
  })

  it("is hushed while all is black as the power goes out, and goes on where it would be", () => {
    const { over, clunks } = BLACKOUT
    const minute = 2 * DAY + 13 * HOUR
    const now = inn(minute)
    const after = (seconds: number) => {
      const out = now.step - seconds * CONFIG.stepsPerSecond
      return recordAt(inn(minute, { power: { out, work: 0 } }))!
    }
    const { since } = recordAt(now)!
    expect(after(clunks[0] / 2).isHushed).toBeUndefined()
    expect(after((clunks.at(-1)! + over) / 2)).toMatchObject({
      ...{ since, isHushed: true },
    })
    expect(after(over + 1).isHushed).toBeUndefined()
  })

  it("lets each piece ring out, and is quiet for a while between two of them", () => {
    const secondsIn = (minutes: number) =>
      stepsIn(minutes, CONFIG) / CONFIG.stepsPerSecond
    for (const day of LATER_DAYS) {
      const [from, until] = dayFrom(day)
      const all = Array.from({ length: until - from }, (_, i) =>
        recordAt(inn(from + i)),
      )
      const quiet = all.filter((now) => now === null)
      expect(secondsIn(quiet.length)).toBeGreaterThan(60)
      for (const name of namesOn(day)) {
        const last = all.findLast((now) => now?.name === name)!
        const left = RECORDS[name] - last.since
        expect(left).toBeLessThanOrEqual(secondsIn(1))
      }
    }
  })

  it("tells how far a piece is, from a little before it begins until it has rung out", () => {
    let last: Playing | null = null
    const [from, until] = dayFrom(2)
    const start = inn(from).step
    const ends: number[] = []
    for (let step = start; step < inn(until).step; step += 1) {
      const now = recordAt(inn(0, { step }))
      if (now && !last) {
        expect(now.since).toBeLessThan(0)
        expect(now.since).toBeGreaterThan(-60)
      }
      if (now && last)
        expect(now.since - last.since).toBeCloseTo(1 / CONFIG.stepsPerSecond)
      if (!now && last) {
        expect(last.since).toBeCloseTo(RECORDS[last.name], 0)
        ends.push(last.since)
      }
      last = now
    }
    expect(ends).toHaveLength(namesOn(2).length)
  })
})
