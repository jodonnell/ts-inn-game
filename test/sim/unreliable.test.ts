import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { stepHandyman } from "@/src/sim/handyman"
import { wagesOf } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { lyleNewsFor } from "@/src/ui/hud/news"
import { isLyleHere, LYLES_DAY, minuteOf, morning, playDay } from "./lylesDay"
import { at, DAY, HOUR } from "./saturday"

const { comes, late, goes, perDay, latePercent, absentPercent, tellsAt } =
  CONFIG.handyman
const { wage } = CONFIG.maid

/** Him as each day begins, on as many days in a row on which he is hired. */
const daysOf = (count: number, seed: number) => {
  let state = morning({}, seed)
  return Array.from({ length: count }, (_, i) => {
    const day = LYLES_DAY + i
    state = stepHandyman(world, at(state, day * DAY + 6 * HOUR + 1), CONFIG)
    return { ...state.handyman!, state }
  })
}
const days = daysOf(400, 5)
const shareOf = (turnsUp: "late" | "never" | undefined) =>
  (100 * days.filter((him) => him.turnsUp === turnsUp).length) / days.length

describe("whether Lyle turns up", () => {
  it("is so on most mornings, but on some he is late, and on some he never does", () => {
    expect(latePercent).toBeGreaterThan(0)
    expect(absentPercent).toBeGreaterThan(0)
    expect(latePercent + absentPercent).toBeLessThanOrEqual(50)
    expect(Math.abs(shareOf("late") - latePercent)).toBeLessThan(8)
    expect(Math.abs(shareOf("never") - absentPercent)).toBeLessThan(8)
  })

  it("goes by when he comes: hours late, or not at all", () => {
    expect(late.from).toBeGreaterThan(comes.to + HOUR)
    expect(late.to).toBeLessThan(goes.from)
    for (const { turnsUp, shift, day } of days) {
      if (turnsUp === "never") {
        expect(shift).toBeUndefined()
        continue
      }
      const { from, to } = turnsUp === "late" ? late : comes
      expect(shift!.from - day * MINUTES_PER_DAY).toBeGreaterThanOrEqual(from)
      expect(shift!.from - day * MINUTES_PER_DAY).toBeLessThan(to)
    }
  })

  it("is the same for all who play from the same state, and not in every game", () => {
    const drawn = (seed: number) =>
      daysOf(12, seed).map(({ turnsUp, shift }) => ({ turnsUp, shift }))
    expect(drawn(5)).toEqual(drawn(5))
    expect(drawn(6)).not.toEqual(drawn(5))
  })

  it("makes no difference to what he is paid", () => {
    const absent = days.find(({ turnsUp }) => turnsUp === "never")!
    expect(wagesOf(absent.state, absent.day, CONFIG).today).toBe(wage + perDay)
  })

  it("is seen: a day without him has none of his work", () => {
    const seed = Array.from({ length: 50 }, (_, i) => i).find(
      (each) => daysOf(1, each)[0].turnsUp === "never",
    )!
    const all = playDay(morning({}, seed), 14 * HOUR, CONFIG)
    expect(all.some(isLyleHere)).toBe(false)
    expect(all.at(-1)!.boards).toEqual({})
  })
})

describe("word of it", () => {
  const [him, isLate, never] = [undefined, "late", "never"].map((turnsUp) =>
    days.find((each) => each.turnsUp === turnsUp)!,
  )
  const newsAt = ({ state, day }: (typeof days)[number], minute: number) =>
    lyleNewsFor(at(state, day * DAY + minute), CONFIG)

  it("comes before he is due, for a while, if he is late or doesn't come", () => {
    expect(tellsAt).toBeLessThan(comes.from)
    expect(tellsAt).toBeGreaterThanOrEqual(CONFIG.bedtime.wakeAt)
    for (const each of [isLate, never]) {
      expect(newsAt(each, tellsAt - 1)).toBeNull()
      expect(newsAt(each, tellsAt + 1)).toEqual({
        ...{ turnsUp: each.turnsUp, day: each.day },
      })
      expect(newsAt(each, comes.from)).toBeNull()
    }
  })

  it("doesn't come if he does", () => {
    for (const minute of [tellsAt - 1, tellsAt + 1, comes.from])
      expect(newsAt(him, minute)).toBeNull()
  })

  it("isn't kept for a day on which nobody has hired him", () => {
    const { state, day } = never
    const { handyman } = state
    const letGo: GameState = {
      ...at(state, (day + 1) * DAY + tellsAt + 1),
      handyman: { ...handyman!, hired: [LYLES_DAY, day + 1] },
    }
    const next = stepHandyman(world, letGo, CONFIG)
    expect(next.handyman!.turnsUp).toBeUndefined()
    expect(lyleNewsFor(next, CONFIG)).toBeNull()
  })

  it("stays long enough to be read", () => {
    const { state, day } = never
    const told = at(state, day * DAY + tellsAt)
    const seconds = 8
    const later = { ...told, step: told.step + seconds * CONFIG.stepsPerSecond }
    expect(lyleNewsFor(later, CONFIG)).not.toBeNull()
    expect(later.step - told.step).toBeLessThan(
      stepsIn(comes.from - tellsAt, CONFIG),
    )
    expect(minuteOf(told)).toBeGreaterThan(0)
  })
})
