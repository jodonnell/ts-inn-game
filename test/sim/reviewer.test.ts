import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { billOf, payBill } from "@/src/sim/checkingOut"
import { todayOf } from "@/src/sim/clock"
import { CLUES, cluesOf } from "@/src/sim/clues"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { dayReportOf } from "@/src/sim/report"
import { stepNotes } from "@/src/sim/reviewer"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { createGame } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import { at, DAY, fridayNight, HOUR, minutesOf, until } from "./saturday"

const { troubles: rules, stars: happiness } = CONFIG
const DAYS = Array.from({ length: 60 }, (_, i) => rules.fromDay + i)

const start = laterDay(world, {
  ...{ seed: 1, players: ["ann", "bob"], event: "reviewer" },
})
const reviewerIn = ({ guests }: GameState) =>
  guests.find(({ reviews }) => reviews)
const latest = (todayOf(start, CONFIG) + 1) * DAY
const comes = until(world, start, (state) => !!reviewerIn(state), { latest })
const came = comes.at(-1)!
const reviewer = reviewerIn(came)!

describe("the day of a reviewer", () => {
  it("is drawn for some later days, and none before", () => {
    let state = createGame(world, { seed: 1, players: ["ann"] })
    const drawn = [0, 1, ...DAYS].map((day) => {
      const morning = at(state, day * DAY + CONFIG.newDay + 1)
      state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
      return state.troubles
    })
    const with_ = drawn.filter(({ reviewerAt }) => reviewerAt !== undefined)
    const share = (100 * with_.length) / DAYS.length
    expect(share).toBeGreaterThan(rules.reviewer.percent * 0.4)
    expect(share).toBeLessThan(rules.reviewer.percent * 1.6)
    for (const { day, reviewerAt, rain, mouseAt } of with_) {
      expect(day).toBeGreaterThanOrEqual(rules.fromDay)
      const time = reviewerAt! - day * DAY
      expect(time).toBeGreaterThanOrEqual(rules.reviewer.comes.from)
      expect(time).toBeLessThan(rules.reviewer.comes.to)
      expect([rain, mouseAt]).toEqual([undefined, undefined])
    }
  })

  it("can be begun on its own, in a game that a save keeps", () => {
    expect(stateOf(start, world)).toBe(start)
    expect(todayOf(start, CONFIG)).toBe(rules.fromDay)
    expect(start.troubles.reviewerAt).toBeGreaterThan(minutesOf(start))
    expect(readSave(writeSave(came))).toEqual({ ok: true, state: came })
  })

  it("has one of those who come in be it, for a single night", () => {
    expect(stateOf(came, world)).toBe(came)
    const today = todayOf(came, CONFIG)
    expect(reviewer).toMatchObject({
      ...{ cameLater: true, plan: "comeIn", cameOn: today },
      checksOut: today + 1,
    })
    const allCame = ({ arrivals }: GameState) => arrivals.due.length === 0
    const evening = until(world, came, allCame, { latest })
    const ids = evening.flatMap((state) =>
      state.guests.filter(({ reviews }) => reviews).map(({ id }) => id),
    )
    expect(new Set(ids)).toEqual(new Set([reviewer.id]))
  })
})

describe("a reviewer", () => {
  it("lets on in passing, which nobody else does", () => {
    const walks = { ...reviewer, plan: "goSit", room: "room-2" } as const
    const now = minutesOf(came)
    const { reviews: _, ...other } = walks
    void _
    for (const line of CLUES.reviewing) {
      expect(cluesOf(walks, now, CONFIG)).toContain(line)
      expect(cluesOf(other, now, CONFIG)).not.toContain(line)
    }
  })

  it("takes a note of what bothers them as it does, aloud", () => {
    const isWaiting = (state: GameState) => reviewerIn(state)?.plan === "wait"
    const waiting = until(world, came, isWaiting, { latest }).at(-1)!
    const { says: _, ...silent } = reviewerIn(waiting)!
    void _
    const near = {
      ...waiting,
      guests: waiting.guests.map((guest) =>
        guest.id === reviewer.id ? silent : guest,
      ),
    }
    const noted = (change: Partial<Guest>) =>
      stepNotes(
        near,
        {
          ...{ ...near, step: near.step + 1 },
          guests: near.guests.map((guest) =>
            guest.id === reviewer.id ? { ...guest, ...change } : guest,
          ),
        },
        CONFIG,
      ).find(({ id }) => id === reviewer.id)!.says?.line
    expect(noted({})).toBeUndefined()
    expect(noted({ ignored: true })).toBe("notesIt")
    expect(noted({ ignored: true, reviews: undefined })).toBeUndefined()
  })
})

describe("what a review is worth", () => {
  const night = fridayNight(world)
  const [first] = night.guests
  /** The state once they have paid, who is a reviewer or not. */
  const paidBy = (change: Partial<Guest>): GameState => {
    const leaves: Guest = {
      ...{ ...first, plan: "checkOut", cameOn: 0, checksOut: 1 },
      ...change,
    }
    const state: GameState = { ...night, guests: [leaves] }
    return payBill(state, first.id, null, state.step, CONFIG)
  }
  const amounts = (change: Partial<Guest>) =>
    paidBy(change).payments.map(({ amount }) => amount)[0]

  it("is far more than others pay if it is good, and less if it is bad", () => {
    const pleased = { madeUp: true } as const
    const upset = { woken: happiness.most } as const
    expect(amounts({ ...pleased, reviews: true })).toBeGreaterThan(
      2 * amounts(pleased),
    )
    expect(amounts({ ...upset, reviews: true })).toBeLessThan(amounts(upset))
    const guest = { ...first, checksOut: 1, cameOn: 0, reviews: true } as const
    expect(billOf(guest)).toBe(amounts({ reviews: true }))
  })

  it("is told in the report of the day they leave, with what they saw", () => {
    const paid = paidBy({ reviews: true, sawLitter: true })
    const day = todayOf(paid, CONFIG)
    const { checkedOut } = dayReportOf(world, paid, day, CONFIG)
    expect(checkedOut).toMatchObject([{ review: true }])
    expect(checkedOut[0].reasons).toContain("sawLitter")
    const plain = dayReportOf(world, paidBy({}), day, CONFIG).checkedOut
    expect(plain[0]).not.toHaveProperty("review")
  })

  it("is kept by a save, and must fit the money", () => {
    const paid = { ...paidBy({ reviews: true }), guests: [] }
    const keys = Object.fromEntries(
      Object.keys(paid.keys).map((room) => [room, "rack" as const]),
    )
    const state = { ...paid, keys }
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    const [{ review: _, ...payment }] = state.payments
    void _
    expect(stateOf({ ...state, payments: [payment] }, world)).toBeNull()
  })
})

it("is a stay like any other to the inn: they are gone the day after", () => {
  const next = (reviewer.checksOut + 1) * DAY
  const isGone = (state: GameState) => !reviewerIn(state)
  const left = until(world, came, isGone, { latest: next }).at(-1)!
  expect(minutesOf(left)).toBeLessThan(next)
  expect(minutesOf(came) % DAY).toBeGreaterThan(9 * HOUR)
  expect(tick(world, left, {}).step).toBe(left.step + 1)
})
