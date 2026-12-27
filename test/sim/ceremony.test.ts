import { describe, expect, it } from "vitest"
import {
  ceremonyAt,
  ceremonyOf,
  longestCeremony,
  paidOn,
} from "@/src/sim/ceremony"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { askedOf } from "@/src/sim/report"
import type { GameState, Payment } from "@/src/sim/state"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, UP_ALL_NIGHT } from "./saturday"

const paid = (stars: number, amount = 100): Payment => ({
  ...{ guest: `guest-${stars}`, room: "room-1", stars },
  ...{ amount, fullPrice: (amount * 100) / CONFIG.paysPercent[stars] },
  ...{ reasons: [], paidAt: 0 },
})
const TWO = [paid(4, 90), paid(2)]

/** All that is seen of it, a step after another, until it can be closed. */
const watch = (payments: readonly Payment[]) => {
  const { steps } = ceremonyOf(payments, CONFIG)
  return Array.from({ length: steps + 1 }, (_, i) =>
    ceremonyAt(payments, steps - i, CONFIG),
  )
}

describe("the reveal of the report", () => {
  it("starts with nothing, and ends with all of it", () => {
    const seen = watch(TWO)
    expect(seen[0]).toEqual({
      ...{ stars: [null, null], taken: 0, isAllShown: false, canClose: false },
    })
    expect(seen.at(-1)).toEqual({
      ...{ stars: [4, 2], taken: 190, isAllShown: true, canClose: true },
    })
  })

  it("has each guest pay, and then their stars one by one, before the next", () => {
    const rows = watch(TWO).map(({ stars }) => JSON.stringify(stars))
    expect([...new Set(rows)].map((row) => JSON.parse(row) as unknown)).toEqual(
      [
        ...[
          [null, null],
          [0, null],
          [1, null],
          [2, null],
          [3, null],
        ],
        ...[
          [4, null],
          [4, 0],
          [4, 1],
          [4, 2],
        ],
      ],
    )
  })

  it("counts the money up after that, and never down", () => {
    const seen = watch(TWO)
    const counts = seen.map(({ taken }) => taken)
    expect(counts).toEqual(counts.toSorted((a, b) => a - b))
    expect(new Set(counts).size).toBeGreaterThan(5)
    const first = seen.find(({ taken }) => taken > 0)!
    expect(first.stars).toEqual([4, 2])
    expect(counts.every(Number.isInteger)).toBe(true)
  })

  it("can only be closed a moment after all of it is there", () => {
    const seen = watch(TWO)
    const shown = seen.findIndex(({ isAllShown }) => isAllShown)
    expect(seen[shown].taken).toBe(190)
    expect(seen.findIndex(({ canClose }) => canClose)).toBe(
      shown + CONFIG.closeSteps,
    )
  })

  it("is shorter with nobody to tell of, and never drags on", () => {
    const stepsOf = (guests: number) =>
      ceremonyOf(Array<Payment>(guests).fill(paid(5)), CONFIG).steps
    expect(stepsOf(0)).toBeLessThan(stepsOf(1))
    expect(stepsOf(1)).toBeLessThan(stepsOf(2))
    for (const guests of [0, 1, 5, 30, 500])
      expect(stepsOf(guests)).toBeLessThanOrEqual(longestCeremony(CONFIG))
    expect(longestCeremony(CONFIG)).toBeLessThan(15 * CONFIG.stepsPerSecond)
  })
})

describe("who reads the report", () => {
  const E = { ...NO_INPUT, interactPressed: true }
  const step = (state: GameState, input: PlayerInput = NO_INPUT) =>
    frozenTick(inn, state, { ann: input }, UP_ALL_NIGHT)
  const readsOf = ({ players }: GameState) => players[0].reads
  /** They go to bed on a day on which two have paid. */
  const opened = () => {
    const night = fridayNight(inn, { players: ["ann"] })
    const place = inn.rooms["manager-room"].markers["by-bed"]
    const evening = at({ ...night, players: [{ id: "ann", place }] }, DAY + 10)
    return step({ ...evening, payments: TWO }, E)
  }
  const after = (state: GameState, steps: number) => {
    let next = state
    for (let i = 0; i < steps; i += 1) next = step(next)
    return next
  }

  it("sees the reveal for as long as that day's payments take", () => {
    const state = opened()
    expect(paidOn(state, 0, CONFIG)).toEqual(TWO)
    const { steps } = ceremonyOf(TWO, CONFIG)
    expect(readsOf(state)).toBe(steps)
    expect(askedOf(inn, after(state, steps - 1), "ann")?.choices).toEqual([])
    expect(askedOf(inn, after(state, steps), "ann")?.choices).toEqual(["goOn"])
  })

  it("skips to the end of it with a press, but closes nothing with that", () => {
    const skipped = step(after(opened(), CONFIG.closeSteps), E)
    expect(readsOf(skipped)).toBe(CONFIG.closeSteps)
    expect(ceremonyAt(TWO, readsOf(skipped)!, CONFIG)).toMatchObject({
      isAllShown: true,
      canClose: false,
    })
    // Another press doesn't hold it up.
    expect(readsOf(step(skipped, E))).toBe(CONFIG.closeSteps - 1)
  })

  it("skips nothing with a press that was still for the bed", () => {
    const state = opened()
    expect(readsOf(step(state, E))).toBe(readsOf(state)! - 1)
  })
})
