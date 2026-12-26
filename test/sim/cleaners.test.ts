import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedOf } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isFullyClean } from "@/src/sim/faults"
import { cleanersIn, letGoIdOf } from "@/src/sim/hiring"
import { NO_INPUT } from "@/src/shared/sim/input"
import { isToMakeUp } from "@/src/sim/makingUp"
import { wagesOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { towelIdsOf } from "@/src/sim/towels"
import { roomAt, suiteOf } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { DAY_OPENED, grownInn, innWithWing, wing } from "./grownInn"
import { at, DAY, HOUR, minutesOf, QUIET_DAYS } from "./saturday"

/* Whoever cleans a wing is hired by the day, and does all of its rooms: see cleaners.ts. */

const HER = cleanersIn(CONFIG).find((id) => id === wing.cleaner)!
const { perDay, comes, goes } = CONFIG.cleaners[HER]
const { markers } = innWorld.rooms["manager-room"]
/** The rooms that the wing opens with. */
const OPEN = wing.guestRooms.filter((room) => !wing.boardedUp.includes(room))

const hereIn = (state: GameState) => state.cleaners?.[HER]?.here
const hired = (state: GameState, days = [DAY_OPENED]): GameState => ({
  ...state,
  cleaners: { [HER]: { hired: days } },
})
/** The morning on which the wing opens, with nobody else at work, and what follows. */
const play = (start: GameState, until: number) => {
  const states = [tick(innWorld, start, {}, QUIET_DAYS)]
  while (minutesOf(states.at(-1)!) < DAY_OPENED * DAY + until)
    states.push(tick(innWorld, states.at(-1)!, {}, QUIET_DAYS))
  return states
}
/** Sally has come and gone for that day. */
const morning = (): GameState => {
  const inn = innWithWing(DAY_OPENED, DAY_OPENED)
  const maid = { ...inn.maid, day: DAY_OPENED }
  return at({ ...inn, maid }, DAY_OPENED * DAY + comes - 10)
}

describe("hiring who cleans a wing", () => {
  const shopping = (inBed: number, opensOn: number | null): GameState => ({
    ...innWithWing(inBed, opensOn),
    players: [
      { id: "ann", place: markers["by-bed"], inBed, page: "shop", reads: 0 },
    ],
  })
  const choicesOf = (state: GameState) =>
    askedOf(innWorld, state, "ann")?.choices ?? []
  const pick = (state: GameState, choice: string) => {
    const next = frozenTick(innWorld, state, { ann: { ...NO_INPUT, choice } })
    expect(stateOf(next, innWorld)).toBe(next)
    return next
  }

  it("is on offer from the evening before the wing opens on", () => {
    const eve = DAY_OPENED - 1
    expect(choicesOf(shopping(eve, null))).not.toContain(HER)
    expect(choicesOf(shopping(eve, DAY_OPENED + 1))).not.toContain(HER)
    expect(choicesOf(shopping(eve, DAY_OPENED))).toContain(HER)
  })

  it("costs her pay on each day from the next on, until she is let go", () => {
    const start = shopping(DAY_OPENED, DAY_OPENED)
    const wages = (state: GameState, day: number) =>
      wagesOf({ ...state, payments: [] }, day, CONFIG)
    const costs = (state: GameState, day: number) =>
      wages(state, day).today - wages(start, day).today
    const taken = pick(start, HER)
    expect([0, 1, 2].map((by) => costs(taken, DAY_OPENED + by))).toEqual([
      ...[0, perDay, perDay],
    ])
    const later = DAY_OPENED + 2
    expect(wages(taken, later).due - wages(start, later).due).toBe(2 * perDay)
    const [ann] = taken.players
    const back = pick(
      { ...taken, players: [{ ...ann, reads: 0 }] },
      letGoIdOf(HER),
    )
    expect(costs(back, DAY_OPENED + 1)).toBe(0)
  })
})

describe("a day of hers", () => {
  const states = play(hired(morning()), 22 * HOUR)
  const there = states.filter((state) => hereIn(state))

  it("has all rooms of the wing made up that are open, by her alone", () => {
    const [first] = states
    const last = states.at(-1)!
    for (const room of OPEN) {
      expect(isToMakeUp(grownInn, first, room)).toBe(true)
      expect(isFullyClean(grownInn, last, room)).toBe(true)
    }
    const without = play(morning(), 22 * HOUR).at(-1)!
    for (const room of OPEN)
      expect(isFullyClean(grownInn, without, room)).toBe(false)
  })

  it("is spent in no guest room but those of the wing", () => {
    const seen = new Set(
      there.flatMap(
        (state) =>
          suiteOf(grownInn, roomAt(grownInn, hereIn(state)!.place)) ?? [],
      ),
    )
    expect([...seen].toSorted()).toEqual([...OPEN].toSorted())
  })

  it("never has her and Sally make up the same room", () => {
    const { maid } = innWithWing(DAY_OPENED, DAY_OPENED)
    const both = play(hired({ ...morning(), maid }), 16 * HOUR)
    expect(both.some((state) => state.maid.here?.room)).toBe(true)
    for (const state of both) {
      const room = hereIn(state)?.room
      if (room !== undefined) expect(state.maid.here?.room).not.toBe(room)
    }
  })

  it("is over in the evening, with nothing left in her hands", () => {
    const last = states.at(-1)!
    expect(hereIn(last)).toBeUndefined()
    expect(JSON.stringify([last.linen, last.towels, last.bags])).not.toContain(
      HER,
    )
  })

  it("is right in every state, and saved wherever she is", () => {
    for (const state of there.filter((_, i) => i % 97 === 0)) {
      expect(stateOf(state, innWorld)).toBe(state)
      const { players } = state
      const saved = readSave(writeSave({ ...state, players }))
      expect(saved).toEqual({ ok: true, state })
    }
  })

  it("doesn't come before she is hired, nor before the wing is there", () => {
    for (const start of [
      hired(morning(), [DAY_OPENED + 1]),
      hired(innWithWing(DAY_OPENED, DAY_OPENED + 1)),
    ]) {
      const day = play(start, goes)
      expect(day.some((state) => hereIn(state))).toBe(false)
    }
  })

  it("goes on to the other rooms if no more towels can be about", () => {
    const start = hired(morning())
    // As many as there can be lie where nobody washes any, and those of her rooms are used
    const lying = { kind: "floor", ...markers["by-bed"] } as const
    const towels = Object.fromEntries(
      towelIdsOf(grownInn, CONFIG).map((id) => [
        id,
        { ...lying, is: "clean" as const, count: 1 },
      ]),
    )
    const used = OPEN.flatMap((room) => grownInn.rooms[room].litter)
      .filter(({ kind }) => kind === "towels")
      .map(({ id }) => [id, { kind: "used" }] as const)
    const litter = { ...start.litter, ...Object.fromEntries(used) }
    const last = play({ ...start, towels, litter }, goes).at(-1)!
    for (const room of OPEN)
      expect(last.fixtures[bedOf(grownInn, room)!.id].done, room).toBe(true)
  })
})
