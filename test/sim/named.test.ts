import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type NamedId } from "@/src/sim/config"
import { awaitPercy } from "@/src/sim/percy"
import { bringPlumber } from "@/src/sim/plumber"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { startTalk } from "@/src/sim/talking"
import { at, DAY, fridayNight, HOUR, until } from "./saturday"

const day = CONFIG.troubles.fromDay
const noon = day * DAY + 12 * HOUR
/** An empty inn a moment before two come in, on a day for which Percy is drawn. */
const before = (named: readonly NamedId[] = ["percy"]): GameState => {
  const night = fridayNight(world)
  const keys = Object.fromEntries(
    Object.keys(night.keys).map((room) => [room, "rack" as const]),
  )
  return {
    ...{ ...at(night, noon - 1), guests: [], keys },
    arrivals: { day, came: 0, due: [noon, noon + CONFIG.arrivals.later.apart] },
    troubles: {
      ...{ random: 1, day, due: [], seen: [] },
      ...(named.length > 0 && { named }),
    },
  }
}
const bothCame = ({ guests }: GameState) => guests.length === 2
const comeTo = (start: GameState) =>
  until(world, start, bothCame, { latest: noon + 2 * HOUR }).at(-1)!

describe("a guest with a name", () => {
  const now = comeTo(before())
  const [percy, other] = now.guests

  it("is the first to come in on the day that is drawn for them, and once", () => {
    expect(percy).toMatchObject({ named: "percy", ...CONFIG.named.percy })
    expect(other.named).toBeUndefined()
    expect(now.troubles.named).toBeUndefined()
  })

  it("comes one after another if more than one is to come that day", () => {
    const { guests } = comeTo(before(["kevin", "percy"]))
    expect(guests.map(({ named }) => named)).toEqual(["kevin", "percy"])
  })

  it("is no reviewer, who comes in next then", () => {
    const start = before()
    const arrivals = { ...start.arrivals, reviewer: true as const }
    const { guests, arrivals: left } = comeTo({ ...start, arrivals })
    expect(guests.map(({ named }) => named)).toEqual(["percy", undefined])
    expect(guests.map(({ reviews }) => reviews)).toEqual([undefined, true])
    expect(left.reviewer).toBeUndefined()
  })

  it("is no plumber, but still comes after one", () => {
    const came = bringPlumber(world, before(), CONFIG)
    expect(came.guests).toHaveLength(1)
    expect(came.guests[0].plumber).toBeDefined()
    expect(came.guests[0].named).toBeUndefined()
    expect(came.troubles.named).toEqual(["percy"])
  })

  it("is nobody on another day", () => {
    for (const guest of comeTo(before([])).guests)
      expect(guest.named).toBeUndefined()
  })

  it("asks for a room in words of their own", () => {
    const lineOf = (id: string) => {
      const talking = startTalk(now, "ann", id, now.step, CONFIG)
      return talking.players[0].talk?.line
    }
    const waiting = until(
      world,
      now,
      ({ guests }) => guests.every(({ plan }) => plan === "wait"),
      { latest: noon + 3 * HOUR },
    ).at(-1)!
    expect(waiting.guests).toHaveLength(2)
    expect(lineOf(percy.id)).toBe("percyArrives")
    expect(lineOf(other.id)).not.toBe("percyArrives")
  })

  it("is kept by a save, before and after they come", () => {
    for (const state of [before(), now]) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      expect(read).toMatchObject({
        ok: true,
        state: { guests: state.guests, troubles: state.troubles },
      })
    }
    const { troubles } = before()
    const nobody = { ...before(), troubles: { ...troubles, named: ["bob"] } }
    expect(stateOf(nobody, world)).toBeNull()
  })

  it("is expected on that day alone, if nobody comes in on it", () => {
    const full = { ...before(), arrivals: { day, came: 0, due: [] } }
    const night = at(full, (day + 1) * DAY + CONFIG.newDay - 1)
    expect(night.troubles.named).toEqual(["percy"])
    const next = until(world, night, ({ arrivals }) => arrivals.day > day, {
      latest: (day + 1) * DAY + CONFIG.newDay + 5,
    }).at(-1)!
    expect(next.troubles.named).toBeUndefined()
  })
})

describe("Percy Vale", () => {
  it("is to come once his event begins, but not while he is there", () => {
    const quiet = before([])
    expect(awaitPercy(world, quiet).troubles.named).toEqual(["percy"])
    const [guest] = fridayNight(world).guests
    const guests = [{ ...guest, named: "percy" as const }]
    const there = { ...quiet, guests }
    expect(awaitPercy(world, there)).toBe(there)
  })
})
