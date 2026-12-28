import { describe, expect, it } from "vitest"
import { doBreakfast, HELP_THEMSELVES } from "@/src/game/sim/breakfast"
import { NEW_EVENTS } from "@/src/game/sim/events/list"
import { stateOf } from "@/src/game/sim/check"
import { FIRST_DAY } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { innHas } from "@/src/game/sim/storeroom"
import {
  isEvening,
  REGULAR,
  REGULAR_IDS,
  REGULARS,
} from "@/src/game/sim/stories/regulars"
import type { Regular, RegularId } from "@/src/game/sim/stories/state"
import { lineOf } from "@/src/outside/town/sim/lines"
import { packOf } from "@/src/outside/town/sim/packing"
import { timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { Guest } from "@/src/sim/state"
import { findRoom, roomAt } from "@/src/sim/world"
import {
  after,
  atTime,
  begun,
  emptied,
  lodgerIn,
  minuteOf,
  pressing,
  until,
  withAt,
  withoutAskers,
  withTown,
} from "./days"

/* Guests who come back: five of them, three times each. */

const HOUR = 60
const PLAYERS = [[["ann"]], [["ann", "bob"]]] as const

/** A day on which all is well, with a room for whoever comes, and nobody but them to come. */
const calmAt = (
  days: number,
  hour: number,
  players: readonly string[] = ["ann"],
  hasRoom = true,
): WholeState => {
  const from = withoutAskers(begun(players))
  const room = from.guests.find(({ id }) => id === lodgerIn(from))!.room!
  const then = hasRoom ? emptied(from, room) : from
  const state = atTime(then, (days * 24 + hour) * HOUR)
  const day = todayOf(state, CONFIG)
  const { events: _, ...town } = state.town!
  void _
  const fed = state.guests.map(({ id }) => id)
  return {
    ...state,
    troubles: { ...state.troubles, day, due: [] },
    arrivals: { ...state.arrivals, day, due: [] },
    guests: state.guests.map((guest) => ({ ...guest, checksOut: day + 9 })),
    town: {
      ...town,
      stock: { ...town.stock, food: 9, water: 9 },
      supplied: { day, food: fed, water: fed },
    },
  }
}
const regularOf = ({ town }: WholeState, who: RegularId): Regular =>
  town!.stories!.regulars![who]!
const withRegulars = (
  state: WholeState,
  regulars: Partial<Record<RegularId, Regular>>,
  last?: number,
) =>
  withTown(state, {
    stories: {
      ...(last !== undefined && { last }),
      ...{ residents: {}, made: [], regulars },
    },
  })
const DONE: Regular = { visits: REGULAR.visits, does: "away", day: 0 }
/** With only one of them who could still come, after so many visits. */
const only = (
  state: WholeState,
  who: RegularId,
  more: Partial<Regular> = {},
): WholeState =>
  withRegulars(state, {
    ...Object.fromEntries(REGULAR_IDS.map((id) => [id, DONE])),
    [who]: { visits: 0, does: "away", day: 0, ...more },
  })
const guestOf = (state: WholeState, who: RegularId): Guest | undefined =>
  state.guests.find(({ id }) => id === regularOf(state, who).guest)

/** With somebody of them who stays here now, in a seat in the lobby. */
const staying = (
  who: RegularId,
  more: Partial<Regular> = {},
  hour = 15,
  players: readonly string[] = ["ann"],
): WholeState => {
  const state = calmAt(4, hour, players, false)
  const id = lodgerIn(state)
  const day = todayOf(state, CONFIG)
  const was = state.guests.find((each) => each.id === id)!
  // As if they had slept on the days that were left out.
  const at = Math.floor(timeOf(state, CONFIG))
  const tired = { ...was.tired, level: CONFIG.arrivals.tired.to, at }
  const guest: Guest = { ...was, tired, checksOut: day + 1 }
  const guests = state.guests.map((each) => (each.id === id ? guest : each))
  return only({ ...state, guests }, who, {
    ...{ does: "here", day, guest: id, heard: ["Hello"] },
    hasRoom: true,
    ...more,
  })
}
const press = (state: WholeState, id = "ann") =>
  after(state, 1, { [id]: pressing })
/** What the first press of a player beside them has them say, and the state once they have said it. */
const hearing = (state: WholeState, who: RegularId, id = "ann") => {
  let now = press(withAt(state, guestOf(state, who)!.place, id), id)
  const line = now.town!.talks[id]?.line
  for (let i = 0; line && i < lineOf(line).pages; i += 1) now = press(now, id)
  expect(now.town!.talks[id]).toBeUndefined()
  return { line, state: now }
}
/** Without them, as after they have paid and left. */
const gone = (state: WholeState, who: RegularId): WholeState => {
  const { guest: whose } = regularOf(state, who)
  const room = guestOf(state, who)?.room
  const left = room ? emptied(state, room) : state
  const guests = left.guests.filter(({ id }) => id !== whose)
  return after({ ...left, guests }, 1)
}
const isRight = (state: WholeState) =>
  expect(stateOf(structuredClone(state), innWorld)).not.toBeNull()

describe.each(PLAYERS)("somebody who comes back, for %j", (players) => {
  const calm = calmAt(5, 11, players)
  it.each(REGULAR_IDS)("is %s, for one night, as nobody else looks", (who) => {
    const came = after(only(calm, who), 2)
    const guest = guestOf(came, who)!
    expect(guest.look).toBe(REGULARS[who].look)
    expect(guest.checksOut).toBe(todayOf(came, CONFIG) + 1)
    const looks = came.guests.map(({ look }) => look)
    expect(looks.filter((look) => look === guest.look)).toHaveLength(1)
    expect(regularOf(came, who)).toMatchObject({ visits: 0, does: "here" })
    isRight(came)
  })
})

describe("when they come", () => {
  const calm = calmAt(5, 11)
  const day = todayOf(calm, CONFIG)
  const [first, second] = REGULAR_IDS
  const comes = (state: WholeState, who = first) =>
    after(state, 2).town!.stories?.regulars?.[who]?.does === "here"

  it("isn't before some days have gone by, and then one after another", () => {
    const { stories: _, ...town } = calm.town!
    void _
    const fresh = { ...calm, town }
    expect(
      comes(atTime(fresh, -24 * HOUR * (day - FIRST_DAY) + 11 * HOUR)),
    ).toBe(false)
    const came = after(fresh, 5).town!.stories!.regulars!
    expect(Object.values(came).map(({ does }) => does)).toEqual(["here"])
  })

  it("is at least three days after they left", () => {
    const left = (ago: number) =>
      only(calm, first, { visits: 1, day: day - ago, last: "well" })
    expect(REGULAR.apart).toBeGreaterThanOrEqual(3)
    expect(comes(left(REGULAR.apart - 1))).toBe(false)
    expect(comes(left(REGULAR.apart))).toBe(true)
  })

  it("isn't after three visits", () => {
    expect(comes(only(calm, first, DONE))).toBe(false)
  })

  it("isn't on a day on which something of a story has begun, nor of a fever", () => {
    const ready = only(calm, first)
    const { regulars } = ready.town!.stories!
    expect(comes(withRegulars(calm, regulars!, day))).toBe(false)
    expect(comes(withTown(ready, { fevered: day }))).toBe(false)
  })

  it("isn't without a room that is ready, nor by night", () => {
    const keys = Object.fromEntries(
      Object.entries(calm.keys).map(([room, at]) => [
        room,
        at === "rack" ? ({ kind: "guest", id: "nobody" } as const) : at,
      ]),
    )
    expect(comes(only({ ...calm, keys }, first))).toBe(false)
    expect(comes(only(calmAt(5, 20), first))).toBe(false)
  })

  it("isn't while the sign says that there is no room, or is dark for want of fuel", () => {
    const ready = only(calm, first)
    expect(comes({ ...ready, noVacancy: true })).toBe(false)
    const empty = { out: ready.step, work: 0, noFuel: true } as const
    const dark = withTown(ready, {
      ...{ tank: 0, stock: { ...ready.town!.stock, fuel: 0, littleFuel: 0 } },
    })
    expect(comes({ ...dark, power: empty })).toBe(false)
  })

  it("is in the turn of who has waited longest", () => {
    const both = withRegulars(calm, {
      [first]: { visits: 1, does: "away", day: day - 5, last: "well" },
      [second]: { visits: 1, does: "away", day: day - 6, last: "well" },
    })
    expect(comes(both)).toBe(false)
    expect(comes(both, second)).toBe(true)
  })
})

describe("what they say at the desk", () => {
  /** Waiting there, with a player behind it. */
  const waiting = (who: RegularId, more: Partial<Regular>) => {
    const comes = after(only(calmAt(5, 11), who, more), 1)
    const waits = until(comes, (now) => guestOf(now, who)?.plan === "wait")
    return withAt(waits, { x: innWorld.desk.x, y: innWorld.desk.y })
  }
  const who = REGULAR_IDS[0]

  it.each([
    [{}, "1Hello"],
    [{ visits: 1, last: "well" }, "2Well"],
    [{ visits: 1, last: "badly" }, "2Badly"],
    [{ visits: 2, last: "well" }, "3Well"],
    [{ visits: 2, last: "badly" }, "3Badly"],
    [{ visits: 1, last: "badly", wasFull: true }, "Full"],
  ] as const)("goes by how it was: %j", (more, line) => {
    const begins = after(waiting(who, more), 1)
    expect(begins.town!.talks.ann?.line).toBe(`${who}${line}`)
    // Nobody asks for a room in the middle of it.
    const talkOf = ({ players }: WholeState) => players[0].talk
    expect(talkOf(after(begins, 5))).toBeUndefined()
    let now = begins
    for (let i = 0; i < 5 && now.town!.talks.ann; i += 1) now = press(now)
    expect(regularOf(now, who).heard).toEqual(["Hello"])
    isRight(now)
    // Then they do as anybody does.
    const asks = after(now, 2)
    expect(asks.town!.talks.ann).toBeUndefined()
    expect(talkOf(asks)?.guest).toBe(regularOf(asks, who).guest)
  })

  it("is said first to who has a key for them in hand, too", () => {
    const comes = waiting(who, {})
    const [room] = Object.entries(comes.keys).find(([, at]) => at === "rack")!
    const has = { kind: "player", id: "ann" } as const
    const keys = { ...comes.keys, [room]: has }
    const begins = press({ ...comes, keys })
    expect(begins.town!.talks.ann?.line).toBe(`${who}1Hello`)
    expect(guestOf(begins, who)!.room).toBeNull()
  })
})

describe("what they bring", () => {
  const given = (who: RegularId, last?: Regular["last"]) => {
    const visits = last ? 1 : 0
    const more = { visits, hasRoom: undefined, ...(last && { last }) }
    const state = staying(who, more)
    const id = regularOf(state, who).guest!
    const without = {
      ...state,
      guests: state.guests.map((guest) =>
        guest.id === id ? { ...guest, room: null } : guest,
      ),
    }
    const what = REGULARS[who].brings
    const next = after(without, 1)
    const room = state.guests.find((each) => each.id === id)!.room
    const has = {
      ...next,
      guests: next.guests.map((guest) =>
        guest.id === id ? { ...guest, room } : guest,
      ),
    }
    return innHas(after(has, 2).town!, what) - innHas(state.town!, what)
  }

  it.each(REGULAR_IDS)("is something of %s if it went well", (who) => {
    expect(given(who, "well")).toBe(1)
    expect(given(who, "badly")).toBe(0)
    expect(given(who)).toBe(0)
  })
})

describe("what each wants", () => {
  const gotBy = (state: WholeState, who: RegularId) => regularOf(state, who).got
  const lastBy = (state: WholeState, who: RegularId) =>
    regularOf(gone(state, who), who).last

  it("is light for Silas: well if it never went out, also for a moment", () => {
    const stays = after(staying("silas"), 1)
    expect(lastBy(stays, "silas")).toBe("well")
    const out = { out: stays.step, work: 0, noFuel: true } as const
    const dark = after({ ...withTown(stays, { tank: 0 }), power: out }, 1)
    expect(regularOf(dark, "silas").got).toBe("no")
    const again = after({ ...dark, power: stays.power }, 1)
    expect(lastBy(again, "silas")).toBe("badly")
  })

  it("is a proper breakfast for Kevin", () => {
    const morning = staying("kevin", {}, 9)
    const { guest } = regularOf(morning, "kevin")
    const day = todayOf(morning, CONFIG)
    const having = (how: "proper" | "thin", food: readonly string[]) =>
      after(
        withTown(morning, {
          breakfast: { day, had: [], set: { since: morning.step, how } },
          supplied: { day, food },
        }),
        1,
      )
    expect(gotBy(having("proper", [guest!]), "kevin")).toBe("yes")
    // There was too little of it, and none for him
    expect(gotBy(having("proper", ["another"]), "kevin")).toBeUndefined()
    expect(gotBy(having("thin", [guest!]), "kevin")).toBeUndefined()
    expect(lastBy(having("thin", [guest!]), "kevin")).toBe("badly")
  })

  /** On the morning on which Kevin leaves, up in his room, before he has decided when to go. */
  const lastMorning = (random: number) => {
    const stays = staying("kevin", {}, 7)
    const { guest: id } = regularOf(stays, "kevin")
    const day = todayOf(stays, CONFIG)
    const guests = stays.guests.map((guest) => {
      if (guest.id !== id) return guest
      const { seat: _, busyUntil: __, outing: ___, ...rest } = guest
      void [_, __, ___]
      const place = innWorld.guestRooms[guest.room!].guestDestination
      const now = Math.floor(timeOf(stays, CONFIG))
      return {
        ...({ ...rest, place, plan: "stay", doing: "reading" } as const),
        ...{ cameOn: day - 1, checksOut: day, alarm: now },
      }
    })
    // Nobody has had anything yet.
    const { supplied: _, ...town } = stays.town!
    void _
    return { ...stays, random, guests, town }
  }

  it("is there for him whenever it is served, and also as he goes", () => {
    const nine = 9 * HOUR
    for (const random of [1, 77, 4242, 900001])
      for (const at of [8 * HOUR, nine, HELP_THEMSELVES - 6]) {
        const before = until(lastMorning(random), (now) => minuteOf(now) >= at)
        const set = doBreakfast(before, "ann", "setOut", CONFIG)
        const proper = doBreakfast(set, "ann", "addRest", CONFIG)
        expect(gotBy(after(proper, 1), "kevin"), `${random}, ${at}`).toBe("yes")
      }
  })

  it("keeps him until guests have helped themselves, and no longer than anybody", () => {
    for (const random of [1, 77, 4242, 900001]) {
      const { checkOutAt } = guestOf(after(lastMorning(random), 2), "kevin")!
      const minute = checkOutAt! % (24 * HOUR)
      expect(minute).toBeGreaterThanOrEqual(HELP_THEMSELVES + 30)
      expect(minute).toBeLessThan(CONFIG.checkOut.to)
    }
  })

  it("is a blanket for Judith, whom one gives it with E", () => {
    const stays = staying("judith")
    expect(hearing(stays, "judith").line).toBeUndefined()
    const has = withTown(stays, { chest: packOf(["blanket"], 40) })
    const { line, state } = hearing(has, "judith")
    expect(line).toBe("judithGets")
    expect(innHas(state.town!, "blanket")).toBe(0)
    expect(gotBy(state, "judith")).toBe("yes")
    // Only once
    const more = withTown(state, { chest: packOf(["blanket"], 40) })
    expect(hearing(more, "judith").line).toBeUndefined()
    isRight(state)
  })

  it("is to be talked to for Hugo, in the evening", () => {
    expect(hearing(staying("hugo"), "hugo").line).toBeUndefined()
    const evening = staying("hugo", {}, 19)
    expect(isEvening(evening, CONFIG)).toBe(true)
    const { line, state } = hearing(evening, "hugo")
    expect(line).toBe("hugo1Chat")
    expect(gotBy(state, "hugo")).toBe("yes")
    expect(lastBy(state, "hugo")).toBe("well")
    expect(lastBy(evening, "hugo")).toBe("badly")
  })

  it("is not to wait for Stanley, once he stands at the desk", () => {
    const came = after(only(calmAt(5, 11), "stanley"), 1)
    const waits = until(came, (now) => guestOf(now, "stanley")?.plan === "wait")
    const { room } = calmAt(5, 11).guests.find(({ room }) => room !== null)!
    const keyAfter = (steps: number) => {
      const later = { ...after(waits, 1), step: waits.step + steps }
      const id = regularOf(later, "stanley").guest
      const guests = later.guests.map((guest) =>
        guest.id === id ? { ...guest, room } : guest,
      )
      return gotBy(after({ ...later, guests }, 1), "stanley")
    }
    expect(keyAfter(5)).toBe("yes")
    const most = (REGULAR.waits * CONFIG.stepsPerDay) / (24 * HOUR)
    expect(keyAfter(Math.ceil(most) + 5)).toBe("no")
  })

  it("has them add to their bill, as they are about to leave", () => {
    const stays = staying("judith", { got: "yes" })
    const id = regularOf(stays, "judith").guest
    const leaves = {
      ...stays,
      guests: stays.guests.map((guest) =>
        guest.id === id ? { ...guest, plan: "checkOut" as const } : guest,
      ),
    }
    const guest = guestOf(after(leaves, 3), "judith")!
    expect(guest).toMatchObject({ favor: true, adds: REGULAR.adds })
  })
})

describe("in the evening", () => {
  it.each(REGULAR_IDS)(
    "%s has something to tell on each visit, once",
    (who) => {
      for (const visits of [0, 1, 2]) {
        const more = visits > 0 ? { visits, last: "well" as const } : {}
        const evening = staying(who, more, 19)
        const { line, state } = hearing(evening, who)
        expect(line).toBe(`${who}${visits + 1}Chat`)
        expect(hearing(state, who).line).toBeUndefined()
      }
    },
  )

  it("they come down and sit in the lobby", () => {
    const evening = staying("hugo", {}, REGULAR.evening.from / HOUR + 0.6)
    const id = regularOf(evening, "hugo").guest
    const upstairs = {
      ...evening,
      guests: evening.guests.map((guest) => {
        if (guest.id !== id) return guest
        const { seat: _, busyUntil: __, says: ___, ...rest } = guest
        void [_, __, ___]
        const place = innWorld.guestRooms[guest.room!].guestDestination
        return {
          ...rest,
          plan: "stay" as const,
          doing: "reading" as const,
          place,
        }
      }),
    }
    const lobby = roomAt(innWorld, innWorld.desk)
    const down = until(upstairs, (now) => {
      const { plan, place } = guestOf(now, "hugo")!
      return plan === "sit" && findRoom(innWorld, place) === lobby
    })
    isRight(down)
    expect(guestOf(after(down, 100), "hugo")!.plan).toBe("sit")
  })
})

describe("as they leave", () => {
  it("they count a visit, and remember it", () => {
    const left = gone(staying("silas", { got: "yes" }), "silas")
    expect(regularOf(left, "silas")).toEqual({
      ...{ visits: 1, does: "away", last: "well" },
      day: todayOf(left, CONFIG),
    })
    isRight(left)
  })

  it("they don't if there was no room for them, but say so", () => {
    const came = after(
      only(calmAt(5, 11), "kevin", { visits: 1, last: "well" }),
      2,
    )
    expect(guestOf(came, "kevin")!.room).toBeNull()
    expect(regularOf(gone(came, "kevin"), "kevin")).toEqual({
      ...{ visits: 1, does: "away", last: "well", wasFull: true },
      day: todayOf(came, CONFIG),
    })
  })

  it.each(REGULAR_IDS)(
    "%s leaves something for good after the third",
    (who) => {
      for (const got of ["yes", "no"] as const) {
        const stays = staying(who, { visits: 2, last: "well", got })
        const id = regularOf(stays, who).guest
        const place = { x: innWorld.desk.x, y: innWorld.desk.y }
        const atDesk = {
          ...stays,
          guests: stays.guests.map((guest) =>
            guest.id === id
              ? { ...guest, place, plan: "checkOut" as const }
              : guest,
          ),
        }
        const begins = after(withAt(atDesk, place), 1)
        expect(begins.town!.talks.ann?.line).toBe(
          `${who}${got === "yes" ? "ByeWell" : "ByeBadly"}`,
        )
        const left = gone(stays, who)
        expect(left.town!.stories!.made).toEqual([REGULARS[who].leaves])
        expect(regularOf(left, who).visits).toBe(REGULAR.visits)
        isRight(left)
      }
    },
  )
})

describe("an event that somebody of the guests is needed for", () => {
  /** With all others on their way out, and so much fuel that some can be taken. */
  const alone = (who: RegularId) => {
    const stays = staying(who, {}, 14)
    const { guest: whose } = regularOf(stays, who)
    const day = todayOf(stays, CONFIG)
    const guests = stays.guests.map((guest): Guest => {
      if (guest.id !== whose) return { ...guest, plan: "goOut" }
      const { seat: _, busyUntil: __, ...rest } = guest
      void [_, __]
      const place = innWorld.guestRooms[guest.room!].guestDestination
      const room = { ...rest, place, plan: "stay", doing: "reading" } as const
      return { ...room, checksOut: day + 2 }
    })
    return withTown({ ...stays, guests }, { tank: 10_000_000 })
  }

  const all = [
    ...["hose", "went-out", "fever", "mr-halloway"],
    ...["own-air", "vote", "walk-along", "one-too-many"],
  ]
  it.each(all)("isn't %s for them", (event) => {
    const { start } = NEW_EVENTS.find(({ id }) => id === event)!
    const theirs = alone("judith")
    expect(start(innWorld, theirs, CONFIG)).toBe(theirs)
    // Anybody else would do.
    const { stories: _, ...town } = theirs.town!
    void _
    const others = { ...theirs, town }
    expect(start(innWorld, others, CONFIG)).not.toBe(others)
  })
})
