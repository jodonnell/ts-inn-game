import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { hasLoot } from "@/src/sim/loot"
import { innWorld as world } from "@/src/sim/rooms"
import { startThief } from "@/src/sim/thief"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { morning, NEVER, untilSo } from "./downstairs"
import { DAY, HOUR, minutesOf } from "./saturday"

/*
 * How it comes that one of the guests is a thief, and who that is: see thief.ts.
 */

describe("a day with a thief", () => {
  const noon = 12 * HOUR
  const rooms = ["room-2", "room-3", "room-4"]
  const before = (later = 5): GameState => ({
    ...morning({
      ...{ rooms, minutes: noon },
      change: { busyUntil: noon + 9 * HOUR },
    }),
    troubles: {
      ...{ random: 1, day: 0, seen: ["thief"] },
      due: [{ id: "thief", at: noon + later }],
    },
  })
  const thievesIn = ({ guests }: GameState) =>
    guests.filter(({ thief }) => thief !== undefined)

  it("has one of those who are in be it, by chance, who takes something soon", () => {
    const start = before()
    const states = untilSo(
      start,
      ({ guests }) => guests.some(hasLoot),
      ...([NEVER, 2 * HOUR] as const),
    )
    const first = states.find((state) => thievesIn(state).length > 0)!
    expect(minutesOf(first)).toBeGreaterThanOrEqual(noon + 5)
    expect(minutesOf(first)).toBeLessThan(noon + 6)
    for (const state of states)
      expect(thievesIn(state).length).toBeLessThanOrEqual(1)
    expect(first.thiefWaits).toBeUndefined()
    expect(stateOf(first, world)).toBe(first)
    const who = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const isOne = (state: GameState) => thievesIn(state).length > 0
      const [one] = thievesIn(
        untilSo(before(4 + seed), isOne, NEVER, HOUR).at(-1)!,
      )
      return one.room
    })
    expect(new Set(who).size).toBeGreaterThan(1)
  })

  it("never has somebody be it who works in the lobby, or on a day that is over", () => {
    const state = before()
    const works = {
      ...state,
      guests: state.guests.map((guest) => ({
        ...guest,
        ...{ purpose: "work" as const, worksHere: true as const },
      })),
    }
    const past = { ...state, troubles: { ...state.troubles, due: [] } }
    for (const start of [works, past])
      expect(
        untilSo(
          start,
          (each) => minutesOf(each) > noon + 10,
          ...([NEVER, HOUR] as const),
        ).some((each) => thievesIn(each).length > 0),
      ).toBe(false)
  })

  it("never has somebody be it who comes back as themselves", () => {
    const state = before()
    const { from } = CONFIG.arrivals.ofTheirOwn
    const guests = state.guests.map((guest, n) => ({
      ...guest,
      look: from + n,
    }))
    const waits = startThief(world, { ...state, guests }, CONFIG)
    expect(thievesIn(waits)).toEqual([])
    expect(thievesIn(startThief(world, state, CONFIG))).toHaveLength(1)
  })

  it("waits until somebody can be one, for the rest of that day", () => {
    const state = before()
    const { guests } = state
    const asleep = guests.map((guest): Guest => {
      return { ...guest, doing: undefined, plan: "goOut" }
    })
    const waits = startThief(world, { ...state, guests: asleep }, CONFIG)
    expect(thievesIn(waits)).toEqual([])
    expect(waits.thiefWaits).toBe(DAY + CONFIG.newDay)
    const saved = { ...state, thiefWaits: waits.thiefWaits }
    expect(stateOf(saved, world)).toBe(saved)
    expect(readSave(writeSave(saved))).toEqual({
      ...{ ok: true, state: saved },
    })
    const over = tick(world, { ...saved, thiefWaits: noon - 1 }, {}, NEVER)
    expect(thievesIn(over)).toEqual([])
    expect(over.thiefWaits).toBeUndefined()
    const can = tick(world, saved, {}, NEVER)
    expect(thievesIn(can)).toHaveLength(1)
    expect(can.thiefWaits).toBeUndefined()
  })

  it.each([1, 2, 3])(
    "can be tried out from shortly before: game %i",
    (seed) => {
      const options = { seed, players: ["ann", "bob"], event: "thief" }
      const begun = laterDay(world, options)
      expect(stateOf(begun, world)).toBe(begun)
      expect(thievesIn(begun)).toEqual([])
      for (const { place } of begun.players)
        expect(roomAt(world, place)).toBe("hallway")
      const states = untilSo(
        begun,
        ({ guests }) => guests.some(hasLoot),
        ...([CONFIG, 5 * HOUR] as const),
      )
      expect(stateOf(states.at(-1)!, world)).toBe(states.at(-1))
    },
  )

  it("is kept by a save, and must be the day it is drawn for", () => {
    const state = before()
    expect(readSave(writeSave(state))).toMatchObject({
      ...{ ok: true, state: { troubles: state.troubles } },
    })
    const due = [{ id: "thief", at: DAY + noon }]
    const troubles = { ...state.troubles, due }
    expect(stateOf({ ...state, troubles }, world)).toBeNull()
  })
})
