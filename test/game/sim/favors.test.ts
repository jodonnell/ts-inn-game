import { describe, expect, it } from "vitest"
import type { Inputs } from "@/src/shared/sim/input"
import { allAtInn } from "@/src/game/sim/people"
import { packOf } from "@/src/outside/town/sim/packing"
import { LOOKED_FOR } from "@/src/outside/town/sim/gives"
import { whatIn } from "@/src/outside/town/sim/packing"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { FAVORS, type Favor } from "@/src/game/sim/favors"
import { innHas } from "@/src/game/sim/storeroom"
import type { Town, WholeState } from "@/src/game/sim/state"
import { payBill } from "@/src/sim/checkingOut"
import { dayOf, MINUTES_PER_DAY, stepsIn, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { stayOf } from "@/src/sim/stays"
import {
  after,
  atTime,
  begun,
  beside,
  pressing,
  withAt,
  withTown,
} from "./days"

/* One guest at a time would like a small thing, which lies somewhere in the town. */

const HOUR = 60
/** With nobody near */
const away = beside("larder")
const DAY = Math.round(stepsIn(MINUTES_PER_DAY, CONFIG))
const asks = "sleeper-room-3-1"
const ann = (state: WholeState) => state.players[0]
const todayOf = (state: WholeState) => dayOf(timeOf(state, CONFIG), CONFIG)
const guestOf = (state: WholeState, id = asks) =>
  state.guests.find((each) => each.id === id)!

/** The next morning, after somebody has been out, with one guest up in the lobby who stays on. */
const morning = (more: Partial<Town> = {}): WholeState => {
  const first = atTime(begun(), (24 + 9) * HOUR)
  const now = Math.floor(timeOf(first, CONFIG))
  const day = todayOf(first)
  const { x, y } = innWorld.desk
  const place = { x, y: y + 5 * CONFIG.unitsPerTile }
  const up = {
    ...first,
    guests: first.guests.map((guest) => {
      if (guest.id !== asks) return { ...guest, checksOut: day }
      const { shift: _, outing: __, alarm: ___, ...rest } = guest
      void [_, __, ___]
      return {
        ...{ ...rest, place, plan: "stand" as const, doing: undefined },
        ...{ checksOut: day + 2, busyUntil: now + 3 * HOUR, decided: day },
      }
    }),
  }
  return withTown(withAt(up, away), { nights: 1, ...more })
}
/** With the player beside whoever asks. */
const near = (state: WholeState): WholeState => {
  const { x, y } = guestOf(state).place
  return withAt(state, { x: x + CONFIG.unitsPerTile, y })
}
const asked = (more: Partial<Town> = {}) => after(near(morning(more)), 1)
const favorOf = (state: WholeState): Favor => state.town!.favor!
const press = (state: WholeState) =>
  after(state, 1, { ann: pressing } satisfies Inputs)
const act = (state: WholeState) => actOf(innWorld, state, ann(state), CONFIG)
const withOne = (state: WholeState): WholeState =>
  withTown(state, { chest: packOf([favorOf(state).what], 40) })

describe("asking", () => {
  it("is done by one guest, once somebody is near", () => {
    expect(after(morning(), 5).town!.favor).toBeUndefined()
    const state = asked()
    expect(favorOf(state)).toMatchObject({ guest: asks, since: state.step })
    expect(Object.keys(LOOKED_FOR)).toContain(favorOf(state).what)
    expect(after(state, 20).town!.favor).toEqual(state.town!.favor)
  })

  it("is for nobody before the first trip", () => {
    expect(asked({ nights: 0 }).town!.favor).toBeUndefined()
  })

  it("is for nobody who leaves too soon for it", () => {
    const first = morning()
    const day = todayOf(first)
    const leaves = {
      ...first,
      guests: first.guests.map((each) => ({ ...each, checksOut: day + 1 })),
    }
    const evening = atTime(leaves, (24 + 18) * HOUR)
    expect(after(near(evening), 1).town!.favor).toBeUndefined()
  })

  it("is for nobody who only does what an event has them do", () => {
    const { step: since } = morning()
    const wentOut = {
      ...({ who: asks, does: "stands", since } as const),
      at: innWorld.desk,
    }
    expect(asked({ events: { wentOut } }).town!.favor).toBeUndefined()
  })

  it("is for one of several things", () => {
    const whats = new Set(
      Array.from({ length: 30 }, (_, seed) => favorOf(asked({ seed })).what),
    )
    expect(whats.size).toBeGreaterThan(2)
  })

  it("isn't done twice by the same guest, nor by two on a day", () => {
    const over = { guest: "somebody", what: "comb", over: "got" } as const
    const first = morning()
    const today = { ...over, since: first.step - 1, said: first.step - 1 }
    expect(asked({ favor: today }).town!.favor).toEqual(today)
    const before = { ...today, since: first.step - DAY, said: 1 }
    expect(favorOf(asked({ favor: before })).guest).toBe(asks)
    expect(asked({ favor: before, asked: [asks] }).town!.favor).toEqual(before)
  })
})

describe("giving", () => {
  it("is what E does first by that guest, once there is one", () => {
    const state = asked()
    expect(act(state)?.kind).not.toBe("give")
    const has = withOne(state)
    expect(act(has)).toEqual({ kind: "give", what: favorOf(state).what })
    expect(act(withAt(has, away))?.kind).not.toBe("give")
  })

  it("takes it out of the storeroom, and has them happier and pay more", () => {
    const has = withOne(asked())
    const { what } = favorOf(has)
    const state = press(has)
    expect(innHas(state.town!, what)).toBe(0)
    expect(favorOf(state)).toMatchObject({ over: "got", said: has.step })
    expect(stayOf(guestOf(state), CONFIG)?.reasons).toContain("favor")
    expect(act(state)?.kind).not.toBe("give")
    const paid = (from: WholeState) => {
      const leaving = {
        ...from,
        guests: from.guests.map((each) =>
          each.id === asks ? { ...each, plan: "checkOut" as const } : each,
        ),
      }
      const left = payBill(leaving, asks, null, leaving.step, CONFIG)
      expect(stateOf(JSON.parse(JSON.stringify(left)), innWorld)).not.toBeNull()
      return left.payments.at(-1)!
    }
    const [more, less] = [paid(state), paid(has)]
    expect(more.fullPrice).toBe(less.fullPrice + FAVORS.pays[what])
    expect(more.amount).toBeGreaterThan(less.amount)
  })

  it("takes it out of their own backpack if the inn has none", () => {
    const state = asked()
    const { what } = favorOf(state)
    const packs = { ann: packOf([what, "wood"], 8), bob: packOf([what], 8) }
    const has = withTown(state, { packs })
    expect(act(has)?.kind).toBe("give")
    const given = press(has)
    expect(whatIn(given.town!.packs.ann)).toEqual(["wood"])
    expect(given.town!.packs.bob).toEqual(packs.bob)
  })

  it("can be done by either of two players", () => {
    const two = begun(["ann", "bob"]).players
    const first = asked()
    const { place } = ann(first)
    const both = {
      ...withTown(withOne(first), { people: allAtInn(["ann", "bob"]) }),
      players: two.map((each, i) => ({
        ...each,
        place: i === 0 ? away : place,
      })),
    }
    const given = after(both, 1, { bob: pressing })
    expect(favorOf(given).over).toBe("got")
  })
})

describe("if it never comes", () => {
  const late = () => {
    const state = withAt(asked(), away)
    return withTown(state, {
      favor: { ...favorOf(state), since: state.step - DAY },
    })
  }

  it("they get over it after a day, and say so once somebody is near", () => {
    const state = after(late(), 1)
    expect(favorOf(state).over).toBe("never")
    expect(favorOf(state).said).toBeUndefined()
    const met = after(near(state), 1)
    expect(favorOf(met).said).toBe(met.step)
    expect(act(withOne(met))?.kind).not.toBe("give")
    expect(stayOf(guestOf(met), CONFIG)).toEqual(
      stayOf(guestOf(asked()), CONFIG),
    )
  })

  it("it is over once they leave", () => {
    const state = asked()
    const leaves = {
      ...state,
      guests: state.guests.map((each) =>
        each.id === asks ? { ...each, plan: "leave" as const } : each,
      ),
    }
    expect(favorOf(after(leaves, 1)).over).toBe("never")
  })
})

it("can be saved, but not with a thing that nobody asks for", () => {
  const { step } = begun()
  const favor: Favor = { guest: asks, what: "comb", since: step }
  const isFine = (more: Partial<Town>) =>
    stateOf(JSON.parse(JSON.stringify(withTown(begun(), more))), innWorld) !==
    null
  expect(isFine({ favor, asked: [asks] })).toBe(true)
  expect(isFine({ favor: { ...favor, over: "got", said: step } })).toBe(true)
  const wrong = { ...favor, what: "trophy" } as unknown as Favor
  expect(isFine({ favor: wrong })).toBe(false)
})
