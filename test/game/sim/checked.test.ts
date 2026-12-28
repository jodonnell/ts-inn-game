import { describe, expect, it } from "vitest"
import { gameRules } from "@/src/game/session/rules"
import type { WholeState } from "@/src/game/sim/state"
import { afternoonInTown, firstTripInTown } from "@/src/game/sim/begin"
import { FIRST_DAY, TOWN_CONFIG } from "@/src/game/sim/config"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { WENT_OUT } from "@/src/game/sim/events/numbers"
import { NEW_EVENTS } from "@/src/game/sim/events/list"
import { upAndAbout, withEvents } from "@/src/game/sim/events/now"
import { timeOf, stepsIn, MINUTES_PER_DAY, todayOf } from "@/src/sim/clock"
import type { Guest } from "@/src/sim/state"
import { newGuestId } from "@/src/sim/arrivals"
import { doorOf } from "@/src/sim/doors"
import { innWorld } from "@/src/sim/rooms"
import { after, atTime, begun, lodgerIn, until, withTown } from "./days"

/*
 * What the game itself makes has to be let through as it is saved and read again, or sent to a
 * friend's window. Each of these once wasn't.
 */

const isRight = (state: WholeState) =>
  gameRules.stateOf(JSON.parse(JSON.stringify(state))) !== null

const first = begun()

const doorTo = (who: string) => {
  const { room } = first.guests.find(({ id }) => id === who)!
  return doorOf(innWorld, room!)!.id
}

describe("a guest who is held by the town", () => {
  const { teller } = first.town!
  const door = doorTo(teller!)

  it("no longer minds their door once it is shut", () => {
    const state: WholeState = {
      ...first,
      doors: { ...first.doors, [door]: false },
      guests: first.guests.map((each) =>
        each.id === teller ? { ...each, doorLeft: "noticed" } : each,
      ),
    }
    const next = after(state, 1)
    expect(next.town!.teller).toBe(teller)
    expect(isRight(next)).toBe(true)
  })
})

describe("a guest who falls ill", () => {
  const before = eventInTown(innWorld, {
    ...{ seed: 5, players: ["ann"], event: "fever" },
  })

  it("goes to their bed, also if they have just said something in passing", () => {
    const state: WholeState = {
      ...before,
      guests: before.guests
        .filter(({ plan }) => plan === "sit")
        .map(({ seat: _, busyUntil: __, ...each }): Guest => {
          void [_, __]
          return { ...each, plan: "goUp", doing: "toBed", passed: true }
        }),
      keys: Object.fromEntries(
        Object.entries(before.keys).map(([room, holder]) => [
          room,
          before.guests.some(
            (each) => each.plan === "sit" && each.room === room,
          )
            ? holder
            : "rack",
        ]),
      ),
    }
    expect(isRight(state)).toBe(true)
    const { start } = NEW_EVENTS.find(({ id }) => id === "fever")!
    const falls = start(innWorld, state, TOWN_CONFIG)
    expect(falls.town!.events?.fever).toBeDefined()
    expect(isRight(falls)).toBe(true)
  })

  it("is fetched, whatever they waited for", () => {
    const lies = until(
      before,
      ({ town }) => town!.events?.fever?.does === "lies",
    )
    const { fever } = lies.town!.events!
    const { step } = lies
    const state = withEvents(
      {
        ...lies,
        guests: lies.guests.map((each) =>
          each.id === fever!.who
            ? {
                ...{ ...each, awaitsLuggage: step, passed: true },
                ...{ wants: { what: "towel", since: step }, calledAt: 0 },
              }
            : each,
        ),
      },
      { fever: { ...fever!, until: 0 } },
    )
    const goes = until(
      state,
      ({ town }) => town!.events!.fever!.does === "leaves",
    )
    expect(isRight(goes)).toBe(true)
  })
})

describe("a guest who came back odd from a walk", () => {
  it("leaves in the morning, also if their luggage never came up", () => {
    const before = eventInTown(innWorld, {
      ...{ seed: 5, players: ["ann"], event: "went-out" },
    })
    const goes = until(before, ({ town }) => !!town!.events?.wentOut)
    const { wentOut } = goes.town!.events!
    const day = stepsIn(MINUTES_PER_DAY, TOWN_CONFIG)
    const morning = atTime({ ...goes, step: goes.step + day }, WENT_OUT.leaves)
    const stands = withEvents(
      {
        ...morning,
        guests: morning.guests.map((each) =>
          each.id === wentOut!.who
            ? { ...each, awaitsLuggage: goes.step }
            : each,
        ),
      },
      { wentOut: { ...wentOut!, does: "stands" } },
    )
    const { step } = NEW_EVENTS.find(({ id }) => id === "went-out")!
    const left = step!(innWorld, stands, 1, TOWN_CONFIG)
    const odd = left.guests.find(({ id }) => id === wentOut!.who)!
    expect(odd.plan).toBe("leave")
    expect(isRight(left)).toBe(true)
  })
})

describe("guests who leave as there is no air left", () => {
  const lodger = lodgerIn(first)
  // As one who came in during play, for them to have been at the desk
  const who = newGuestId(first.arrivals.came + 1)
  const { step } = first
  const now = Math.floor(timeOf(first, TOWN_CONFIG))
  /** What they may be about just then. */
  const ABOUT: Readonly<Record<string, Partial<Guest>>> = {
    "find their door open": { doorLeft: "noticed", doorLeftOpen: true },
    "wait for their luggage": { awaitsLuggage: step },
    "want something": { wants: { what: "towel", since: step }, calledAt: now },
    "complain at the desk": {
      ...{ plan: "complain", wrong: "bed", answer: "given", kept: 7 },
    },
    "wait for a room that they were promised": {
      ...{ plan: "wait", room: null, promisedKey: step, waited: 0 },
    },
    "are to have breakfast": {
      breakfast: { what: "eggs", by: now + MINUTES_PER_DAY / 2 },
    },
  }

  it.each(Object.entries(ABOUT))("go if they %s", (_, more) => {
    const guests = first.guests.map((each): Guest => {
      if (each.id !== lodger) return each
      // Nor made up or not is a room that they don't have.
      const { wasHere: _, notMadeUp: __, ...rest } = upAndAbout(each)
      void [_, __]
      return { ...rest, id: who, ...more }
    })
    const { teller: _teller, ...town } = first.town!
    void _teller
    const stock = { ...town.stock, fuel: 0, littleFuel: 0 }
    const state: WholeState = {
      ...{ ...first, guests },
      arrivals: { ...first.arrivals, came: first.arrivals.came + 1 },
      doors: { ...first.doors, [doorTo(lodger)]: true },
      keys: Object.fromEntries(
        Object.entries(first.keys).map(([room, holder]) => [
          room,
          holder !== "rack" && holder.id === lodger
            ? more.room === null
              ? "rack"
              : { kind: "guest", id: who }
            : holder,
        ]),
      ),
      town: { ...town, stock, tank: 0, air: 1 },
    }
    expect(isRight(state)).toBe(true)
    const gone = until(state, ({ town }) => town!.airing !== undefined, {}, 9)
    expect(gone.guests.find(({ id }) => id === who)?.plan).toBe("leave")
    expect(isRight(gone)).toBe(true)
  })
})

describe("a guest on the phone", () => {
  const reads = first.guests.find(({ doing }) => doing === "reading")!
  const { step } = first
  const at = Math.floor(timeOf(first, TOWN_CONFIG))
  const call = { at, by: reads.id, what: "towel" } as const
  const calls: WholeState = {
    ...first,
    phone: {
      ...{ ...first.phone, day: todayOf(first, TOWN_CONFIG), calls: [call] },
      rings: { by: reads.id, since: step },
    },
  }
  const { rings: _, ...phone } = calls.phone
  void _
  const speaks: WholeState = {
    ...{ ...calls, phone },
    players: first.players.map((each) => ({
      ...each,
      talk: { guest: reads.id, line: "asksForTowel", since: step },
    })),
  }

  it.each([
    ["rings", calls],
    ["speaks", speaks],
  ])("has hung up as they flee, if it still %s", (_, state) => {
    expect(isRight(state)).toBe(true)
    const stock = { ...state.town!.stock, fuel: 0, littleFuel: 0 }
    const gone = until(
      withTown(state, { stock, tank: 0, air: 1, luxuries: true }),
      ({ town }) => town!.airing !== undefined,
      ...([{}, 9] as const),
    )
    expect(gone.guests.find(({ id }) => id === reads.id)?.plan).toBe("leave")
    expect(isRight(gone)).toBe(true)
  })
})

describe("a day in a town", () => {
  it("may bring more guests than one at an inn by itself", () => {
    const day = todayOf(first, TOWN_CONFIG) + 1
    const { newDay } = TOWN_CONFIG
    const left = day * MINUTES_PER_DAY + newDay - timeOf(first, TOWN_CONFIG)
    const empty: WholeState = {
      ...withTown(withEvents(first, {}), { teller: undefined }),
      step: first.step + Math.floor(stepsIn(left, TOWN_CONFIG)) - 1,
      ...{ guests: [], closedRooms: [], reopensOn: {}, projects: {} },
      keys: Object.fromEntries(
        Object.keys(first.keys).map((room) => [room, "rack"]),
      ),
    }
    const days = Array.from({ length: 12 }, (_, random) =>
      until({ ...empty, random }, ({ arrivals }) => arrivals.day === day),
    )
    const rooms = Object.keys(innWorld.guestRooms).length
    const most = rooms + TOWN_CONFIG.arrivals.extra.to - 1
    expect(days.map(({ arrivals }) => arrivals.due.length)).toContain(most)
    expect(days.filter((each) => !isRight(each))).toEqual([])
  })
})

describe("the first trip, to try it out", () => {
  it("begins in the evening, when nobody is hung over any more", () => {
    for (const seed of [1, 2, 3])
      expect(
        isRight(firstTripInTown(innWorld, { seed, players: ["ann"] })),
      ).toBe(true)
  })
})

describe("a game that begins later on a day, to try something out", () => {
  it("has nobody on the phone for a room who isn't any more", () => {
    const { from } = TOWN_CONFIG.bookings.calls
    const at = FIRST_DAY * MINUTES_PER_DAY + from + 1
    const begun = afternoonInTown(
      innWorld,
      { seed: 1, players: ["ann"] },
      TOWN_CONFIG,
      {
        begins: at + 2,
        prepare: (morning) => ({
          ...morning,
          bookings: { random: 1, day: FIRST_DAY, call: { at, who: "thermos" } },
        }),
      },
    )
    expect(todayOf(begun, TOWN_CONFIG)).toBe(FIRST_DAY)
    expect(begun.phone.rings).toBeUndefined()
    expect(isRight(begun)).toBe(true)
  })
})
