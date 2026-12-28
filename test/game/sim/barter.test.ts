import { describe, expect, it } from "vitest"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { BARTER, tipIn } from "@/src/game/sim/barter"
import { wentOut } from "@/src/game/sim/events/wentOut"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { comeHome, goOut } from "@/src/game/sim/leaving"
import type { Town, WholeState } from "@/src/game/sim/state"
import { allCarriedBy } from "@/src/sim/litter"
import { newcomer, newGuestId } from "@/src/sim/arrivals"
import { payBill } from "@/src/sim/checkingOut"
import { dayOf, MINUTES_PER_DAY, timeOf } from "@/src/sim/clock"
import { isToMakeUp } from "@/src/sim/makingUp"
import { OFFERED, type OfferId } from "@/src/sim/offers"
import { innWorld } from "@/src/sim/rooms"
import type { Guest } from "@/src/sim/state"
import { dayOfWork, outFor, own, worker } from "./working"
import {
  after,
  atTime,
  begun,
  beside,
  minuteOf,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* Who asks for a room in a game with a town says what they have for it. */

const HOUR = 60
const roomIds = Object.keys(innWorld.guestRooms)
/** The next who comes in during play */
const NEW = newGuestId(begun().arrivals.came + 1)
const todayOf = (state: WholeState) => dayOf(timeOf(state, CONFIG), CONFIG)
const guestOf = (state: WholeState, id = NEW) =>
  state.guests.find((each) => each.id === id)!

const isValid = (state: WholeState) =>
  stateOf(JSON.parse(JSON.stringify(state)), innWorld) !== null

/** A morning after somebody has been out, with nobody near the desk. */
const morning = atTime(begun(), (24 + 9) * HOUR)
const quiet = (more: Partial<Town> = {}): WholeState =>
  withTown(withAt(morning, beside("larder")), { nights: 1, ...more })

/** Somebody just inside the front door, as others come in. */
const comingIn = (id: string, more: Partial<Guest> = {}): Guest => ({
  ...newcomer(innWorld.wayOut!, morning, CONFIG).guest,
  ...{ id, ...more },
})
const withNew = (state: WholeState, ...guests: Guest[]): WholeState => ({
  ...state,
  arrivals: { ...state.arrivals, came: state.arrivals.came + 1 },
  guests: [...state.guests, ...guests],
})

/** Somebody who has asked, with what they offer, and then a key: of the first room, which is free by then. */
const [room] = roomIds
const settled = (offers: OfferId, more: Partial<Town> = {}) => {
  const state = quiet(more)
  const day = todayOf(state)
  const nights = offers === "work" ? 2 : 1
  const waits: Guest = {
    ...comingIn(NEW, { offers, plan: "wait", place: innWorld.desk }),
    checksOut: day + nights,
    alarm: (day + nights) * MINUTES_PER_DAY + 8 * HOUR,
  }
  const others = state.guests.filter((each) => each.room !== room)
  const { x, y } = innWorld.desk
  const free = {
    ...withAt(state, { x: x + CONFIG.unitsPerTile, y }),
    keys: { ...state.keys, [room]: { kind: "player", id: "ann" } as const },
    arrivals: { ...state.arrivals, came: state.arrivals.came + 1 },
    guests: [...others, { ...waits, answer: "given" as const }],
  }
  const before = after(free, 1)
  const press = { ann: pressing }
  return { before, state: after(before, 1, press) }
}

it("starts from what is possible", () => {
  expect(isValid(morning)).toBe(true)
  expect(isValid(quiet())).toBe(true)
  expect(isValid(after(quiet(), 1))).toBe(true)
  expect(isValid(withNew(quiet(), comingIn(NEW)))).toBe(true)
})

describe("what is offered", () => {
  it("is something by whoever comes in for a room, and is kept", () => {
    const state = after(withNew(quiet(), comingIn(NEW)), 1)
    const { offers } = guestOf(state)
    expect(OFFERED).toContain(offers)
    expect(guestOf(after(state, 30)).offers).toBe(offers)
    expect(isValid(state)).toBe(true)
  })

  it("is nothing by who has booked, nor by who has a room", () => {
    const booked = Object.keys(CONFIG.bookings.callers)[0] as Guest["booked"]
    const state = after(withNew(quiet(), comingIn(NEW, { booked })), 1)
    for (const guest of state.guests) expect(guest.offers).toBeUndefined()
  })

  it("is one thing or another, and work by one at a time", () => {
    const ids = Array.from({ length: 60 }, (_, i) => `guest-${i}`)
    const each = ids.map(
      (id) => guestOf(after(withNew(quiet(), comingIn(id)), 1), id).offers!,
    )
    expect(new Set(each)).toEqual(new Set(OFFERED))
    const works = comingIn("works", { offers: "work" })
    const others = ids.map((id) => {
      const state = withNew(quiet(), works, comingIn(id))
      return guestOf(after(state, 1), id).offers!
    })
    expect(others).not.toContain("work")
  })

  it("is no tip before anybody has been out", () => {
    const ids = Array.from({ length: 60 }, (_, i) => `guest-${i}`)
    const each = ids.map((id) => {
      const state = withNew(quiet({ nights: 0 }), comingIn(id))
      return guestOf(after(state, 1), id).offers!
    })
    expect(each).not.toContain("tip")
  })
})

it("is asked for by more than there are rooms, and by few more", () => {
  const { from, to } = CONFIG.arrivals.extra
  expect(from).toBeGreaterThan(0)
  expect(to - 1).toBeLessThan(roomIds.length)
})

describe("a stay in return", () => {
  it("is one night, or two with a day of work between them", () => {
    const ids = Array.from({ length: 60 }, (_, i) => `guest-${i}`)
    for (const id of ids) {
      const { offers, cameOn, checksOut } = guestOf(
        after(withNew(quiet(), comingIn(id)), 1),
        id,
      )
      if (offers !== "money")
        expect(checksOut - cameOn).toBe(offers === "work" ? 2 : 1)
    }
  })
})

describe("a box", () => {
  for (const what of ["food", "water"] as const)
    it(`of ${what} is in the larder as soon as they have a room, once`, () => {
      const { before, state } = settled(what)
      const had = before.town!.stock[what]
      expect(state.town!.stock[what]).toBe(had + 1)
      expect(after(state, 50).town!.stock[what]).toBe(had + 1)
    })

  it("isn't had from who gets no room", () => {
    const { before } = settled("food")
    expect(after(before, 50).town!.stock.food).toBe(before.town!.stock.food)
  })
})

describe("a tip", () => {
  const { before, state } = settled("tip")
  const [tip] = state.town!.tips ?? []

  it("is known once they have a room", () => {
    expect(before.town!.tips).toBeUndefined()
    expect(state.town!.tips).toHaveLength(1)
    expect(isValid(state)).toBe(true)
  })

  it("is true whenever one goes out, until one has it", () => {
    const { spot, what } = tip
    const there = (out: WholeState) => out.town!.night!.lies[spot]
    const out = goOut(state, state.town!)
    expect(there(out)).toContain(what)
    // On another day all else lies elsewhere.
    const later = withTown(state, { nights: 7, today: undefined })
    const next = goOut(later, later.town!)
    expect(there(next)).toContain(what)

    const home = comeHome(
      ...([
        innWorld,
        out,
        out.town!,
        out.town!.night!,
        "home",
        CONFIG,
      ] as const),
    )
    expect(after(home, 1).town!.tips).toEqual([tip])
    const gone = {
      ...out.town!.night!,
      lies: {
        ...out.town!.night!.lies,
        [spot]: there(out).map((each) => (each === what ? null : each)),
      },
    }
    const took = comeHome(
      ...([innWorld, out, out.town!, gone, "home", CONFIG] as const),
    )
    expect(after(took, 1).town!.tips).toBeUndefined()
  })

  it("is about a place that one gets to, and not the same twice", () => {
    const { map, owns } = state.town!
    const spots = mapOf(map).spots.map(({ id }) => id)
    const all = Array.from({ length: 5 }, () => 0).reduce<Town>(
      (town, _, i) => ({
        ...town,
        tips: [...(town.tips ?? []), tipIn(town, `guest-${i}`)!],
      }),
      { ...state.town!, owns, tips: [] },
    ).tips!
    expect(new Set(all.map(({ spot }) => spot)).size).toBe(all.length)
    for (const { spot } of all) expect(spots).toContain(spot)
  })
})

describe("a day's work", () => {
  const guestAt = (state: WholeState) => guestOf(state, worker.id)
  it("starts from what is possible", () => {
    expect(isValid(dayOfWork())).toBe(true)
  })
  const isAtIt = (state: WholeState) => guestAt(state).works !== undefined

  it("is on the day after, for which they have two nights", () => {
    expect(isAtIt(after(dayOfWork({ cameOn: todayOf(dayOfWork()) }), 5))).toBe(
      false,
    )
    expect(isAtIt(after(dayOfWork(), 5))).toBe(true)
  })

  it("has them make up rooms, and then go back to their own", () => {
    const first = dayOfWork()
    const others = roomIds.filter((id) => id !== own)
    const isDue = (state: WholeState) =>
      others.filter((id) => isToMakeUp(innWorld, state, id))
    expect(isDue(first).length).toBeGreaterThan(0)
    const working = until(
      first,
      (state) => guestAt(state).works?.busy !== undefined,
    )
    expect(isValid(working)).toBe(true)
    const carrying = until(
      working,
      (state) => allCarriedBy(state, worker.id).length > 0,
    )
    expect(isValid(carrying)).toBe(true)
    const last = until(
      working,
      (state) => minuteOf(state) >= BARTER.works.to && !isAtIt(state),
      {},
      8000,
    )
    expect(isDue(last).length).toBeLessThan(isDue(first).length)
    expect(allCarriedBy(last, worker.id)).toEqual([])
    const back = until(last, (state) => guestAt(state).plan === "stay")
    expect(guestAt(back).room).toBe(own)
  })

  it("begins once they have had their coffee", () => {
    const seat = innWorld.seats[0]
    const now = Math.floor(timeOf(dayOfWork(), CONFIG))
    const state = dayOfWork({
      ...{ plan: "sit", doing: "sitting", seat: seat.id, place: seat.down },
      ...{ cup: now + 30, busyUntil: now + 30 },
    })
    expect(isAtIt(after(state, 100))).toBe(false)
    const begun = until(state, isAtIt)
    expect(guestAt(begun).cup).toBeUndefined()
  })

  it("isn't begun by who only does what an event has them do", () => {
    const state = dayOfWork()
    const hose = {
      ...({ who: worker.id, does: "goes", since: state.step } as const),
      ...{ took: 0, most: 0, drops: [] },
    }
    expect(isAtIt(after(withTown(state, { events: { hose } }), 5))).toBe(false)
  })

  it("isn't left for a short walk", () => {
    const working = until(dayOfWork(), isAtIt)
    const next = wentOut.start(innWorld, working, CONFIG)
    expect(next.town!.events?.wentOut).toBeUndefined()
  })

  it("waits for them while they are out", () => {
    const out = dayOfWork()
    const state = {
      ...out,
      guests: out.guests.map((each) =>
        each.id === worker.id ? outFor(each, out) : each,
      ),
    }
    expect(isAtIt(after(state, 20))).toBe(false)
  })
})

it("is worth no money on leaving, unless they had more than the bed", () => {
  const { state } = settled("water")
  const leaves = {
    ...state,
    guests: state.guests.map((each) =>
      each.id === NEW ? { ...each, plan: "checkOut" as const } : each,
    ),
  }
  const paid = payBill(leaves, NEW, null, leaves.step, CONFIG)
  const of = paid.payments.find(({ guest }) => guest === NEW)
  expect(of?.amount ?? 0).toBe(0)
})
