import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { stepTrain } from "@/src/sim/train"
import { stepTroubles } from "@/src/sim/troubles"
import { at, DAY, fridayNight, minutesOf } from "./saturday"
import { withoutSally } from "./withoutSally"

const { troubles: rules, bedtime } = CONFIG
const { train } = rules
const world = withoutSally(innWorld)
const night = fridayNight(world)

/** The step before a day's evening begins, with so many who leave on the next day. */
const evening = (day: number, leaving: number, random = 1): GameState => ({
  ...at(night, day * DAY + bedtime.from),
  step: at(night, day * DAY + bedtime.from).step - 1,
  guests: night.guests.map((guest, i) => ({
    ...guest,
    checksOut: i < leaving ? day + 1 : day + 2,
  })),
  troubles: { random, day },
})
const drawn = (state: GameState) => stepTrain(world, state, CONFIG).troubles

describe("the train that all who leave on a day take", () => {
  it("is drawn on the evening before, about as often as it says", () => {
    const count = 400
    const drawnOn = Array.from({ length: count }, (_, i) =>
      drawn(evening(rules.fromDay, train.atLeast, 7919 * i + 1)),
    )
    const days = drawnOn.flatMap(({ trainOn }) => trainOn ?? [])
    expect(new Set(days)).toEqual(new Set([rules.fromDay + 1]))
    const share = (100 * days.length) / count
    expect(share).toBeGreaterThan(train.percent * 0.7)
    expect(share).toBeLessThan(train.percent * 1.3)
  })

  const always = {
    ...CONFIG,
    troubles: { ...rules, train: { ...train, percent: 100 } },
  }
  const runs = (state: GameState) =>
    stepTrain(world, state, always).troubles.trainOn !== undefined

  it("needs a line, and is never on the first days", () => {
    const { fromDay } = rules
    expect(runs(evening(fromDay, train.atLeast))).toBe(true)
    expect(runs(evening(fromDay, train.atLeast - 1))).toBe(false)
    expect(runs(evening(fromDay - 1, train.atLeast))).toBe(true)
    expect(runs(evening(fromDay - 2, train.atLeast))).toBe(false)
  })

  it("is drawn once an evening", () => {
    const before = evening(rules.fromDay, train.atLeast)
    for (const steps of [-1, 1, 100]) {
      const other = { ...before, step: before.step + steps }
      expect(stepTrain(world, other, always).troubles).toBe(other.troubles)
    }
  })

  it("is all that goes wrong on its day, and is over as the next begins", () => {
    const day = rules.fromDay + 1
    for (let random = 1; random < 40; random += 1) {
      const morning = {
        ...at(night, day * DAY + CONFIG.newDay + 1),
        troubles: { random, day: day - 1, trainOn: day },
      }
      const { troubles } = stepTroubles(world, morning, CONFIG)
      expect(troubles).toEqual({ random: troubles.random, day, trainOn: day })
      const next = { ...at(morning, minutesOf(morning) + DAY), troubles }
      expect(stepTroubles(world, next, CONFIG).troubles.trainOn).toBeUndefined()
    }
  })

  it("is kept by a save, and is today's or tomorrow's, with nothing else", () => {
    const of = (troubles: Partial<GameState["troubles"]>): GameState => ({
      ...at(night, DAY + 12 * 60),
      troubles: { random: 1, day: 1, ...troubles },
    })
    for (const trainOn of [1, 2]) {
      const state = of({ trainOn })
      expect(stateOf(state, world)).toBe(state)
      expect(readSave(writeSave(state), { world })).toMatchObject({
        ...{ ok: true, state: { troubles: state.troubles } },
      })
    }
    const mouseAt = DAY + 13 * 60
    expect(stateOf(of({ trainOn: 2, mouseAt }), world)).not.toBeNull()
    for (const wrong of [
      { trainOn: 0 },
      { trainOn: 3 },
      { trainOn: 1, mouseAt },
    ])
      expect(stateOf(of(wrong), world)).toBeNull()
  })
})
