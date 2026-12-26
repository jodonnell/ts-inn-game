import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isRising } from "@/src/sim/beds"
import { asleepAt } from "@/src/sim/morningAfter"
import { NO_INPUT } from "@/src/shared/sim/input"
import { nextFor } from "@/src/sim/routine"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { isDownstairs } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { SERVED } from "../ending"
import { dyingForOne } from "./coffeeTime"
import { guestIn, morning, ROOM, untilSo } from "./downstairs"
import { DAY, HOUR, minutesOf, PILE_UP_OVER, until } from "./saturday"
import { wornOut } from "./tired"

/*
 * What a guest does next, and the days that come of it: see routine.ts.
 */

const { restless, coffee, purposes } = CONFIG
/** Somebody who wants to get out this much, at this minute. */
const wanting = (level: number, at: number): Pick<Guest, "restless"> => ({
  restless: { level, at, rises: restless.rises.from },
})
const NOON = 12 * HOUR
/** Up in their room at noon, and done with what they did there. */
const up = (change: Partial<Guest> = {}, minutes = NOON) =>
  morning({
    minutes,
    change: { ...wanting(0, minutes), walked: undefined, ...change },
  })
const nextIn = (state: GameState, room = ROOM) =>
  nextFor(world, state, guestIn(state, room), minutesOf(state), CONFIG).does
const cooped = wanting(restless.goFrom, NOON)
const stuck = wanting(restless.full, NOON)
const thirsty = dyingForOne(NOON)
const mildlyThirsty: Pick<Guest, "craving"> = {
  craving: { level: coffee.fetchFrom, at: NOON, rises: coffee.rises.from },
}

describe("what a guest does next", () => {
  it("is to go on in their room while there is nothing they want more", () => {
    expect(nextIn(up())).toBe("staysIn")
    expect(nextIn(up(wanting(restless.goFrom - 1, NOON)))).toBe("staysIn")
  })

  it("is to go out for a while once they want out enough, if they are here to rest", () => {
    expect(nextIn(up(cooped))).toBe("goesOut")
  })

  it("is to come down to a seat, if they can't go out", () => {
    const { from, to } = purposes.rest.leaves
    const rests: readonly (readonly [Partial<Guest>, number?])[] = [
      [{ walked: true }],
      [{ purpose: "party" }],
      [{ purpose: "vacation" }],
      // A Friday
      [{ purpose: "work" }],
      [{ cameOn: 0 }],
      [{}, from - HOUR],
      [{}, to + 1],
    ]
    for (const [change, minutes = NOON] of rests) {
      const bored = { ...wanting(restless.goFrom, minutes), ...change }
      expect(nextIn(up(bored, minutes))).toBe("comesDown")
    }
  })

  it("is to come down to no seat that a child sleeps in", () => {
    const early = DAY + 7 * HOUR
    const bored = {
      ...wanting(restless.full, early),
      walked: true as const,
    }
    const start = up({ ...bored, decided: 1 }, early)
    const seatsIn = (visit: GameState["visit"]) => {
      const state = { ...start, visit }
      const around = [world, state, guestIn(state)] as const
      const next = nextFor(...around, minutesOf(state), CONFIG)
      return next.does === "comesDown" ? next.seats : []
    }
    const [all, left] = [seatsIn(null), seatsIn(SERVED.visit)]
    expect(all.length).toBeGreaterThan(left.length)
    expect(left.length).toBeGreaterThan(0)
    for (const { down } of left)
      for (const { place } of asleepAt(world, CONFIG))
        expect(place).not.toEqual(down)
  })

  it("is what they want the most, and that is a coffee if it is", () => {
    const walks = { ...stuck, ...mildlyThirsty }
    expect(nextIn(up(walks))).toBe("goesOut")
    expect(nextIn(up({ ...cooped, ...thirsty }))).toBe("comesDown")
    expect(nextIn(up(thirsty))).toBe("comesDown")
  })

  it("comes after what they are doing, until they can't stand it any more", () => {
    for (const doing of ["reading", "working"] as const) {
      const busy = { doing, busyUntil: NOON + HOUR }
      expect(nextIn(up({ ...busy, ...cooped }))).toBe("staysIn")
      expect(nextIn(up({ ...busy, ...stuck }))).toBe("goesOut")
      expect(nextIn(up({ ...busy, ...stuck, walked: true }))).toBe("comesDown")
    }
  })

  it("is bed before anything that they want, once they are tired enough", () => {
    expect(nextIn(up({ ...stuck, ...thirsty, ...wornOut }))).toBe("sleeps")
  })

  it("is first of all what they have to do, or wait for", () => {
    const wants = { ...stuck, ...thirsty }
    const start = up(wants)
    const towel = { what: "towel", since: start.step } as const
    for (const change of [
      { checksOut: 0, checkOutAt: NOON + HOUR },
      { decided: undefined },
      { wants: towel },
      { abed: true as const },
      { shift: { from: NOON + HOUR, until: NOON + 5 * HOUR } },
    ])
      expect(nextIn(up({ ...wants, ...change }))).toBe("waits")
    const { id } = guestIn(start)
    const rings = { by: id, since: start.step }
    const phone = { ...start.phone, rings }
    expect(nextIn({ ...start, phone })).toBe("waits")
    const room = "room-3"
    const mousy = morning({ rooms: [room], minutes: NOON, change: wants })
    for (const mouse of ["notYet"] as const)
      expect(nextIn({ ...mousy, mice: { [room]: mouse } }, room)).toBe("waits")
  })

  it("is nothing but a coffee for who has a hangover", () => {
    const ill = { purpose: "party", hungover: true } as const
    expect(nextIn(up({ ...ill, ...stuck }))).toBe("staysIn")
    expect(nextIn(up({ ...ill, ...stuck, ...thirsty }))).toBe("comesDown")
  })

  it("is work, for who does that in the lobby, and a walk is no part of it", () => {
    const works = {
      ...({ purpose: "work", worksHere: true } as const),
      shift: { from: 9 * HOUR, until: 17 * HOUR },
    }
    expect(nextIn(up(works))).toBe("comesDown")
    expect(nextIn(up({ ...works, ...stuck }))).toBe("comesDown")
  })

  it("is the same whoever else is about, in any room", () => {
    const { "room-1": one, "room-2": other } = world.guestRooms
    const [far, near] = [
      { ann: world.desk, bob: world.desk },
      { ann: one.guestDestination, bob: other.guestDestination },
    ].map((players) =>
      morning({
        rooms: [ROOM, "room-1"],
        players,
        minutes: NOON,
        change: cooped,
      }),
    )
    for (const room of [ROOM, "room-1"])
      expect(nextIn(near, room)).toBe(nextIn(far, room))
  })
})

describe("a walk of who only rests", () => {
  const start = up(cooped)
  const states = untilSo(
    start,
    (state) => minutesOf(state) > purposes.rest.leaves.to + HOUR,
    CONFIG,
  )
  const plans = states
    .map((state) => guestIn(state).plan)
    .filter((plan, i, all) => plan !== all[i - 1])

  it("takes an hour to three, once a day, and they come back for the rest of it", () => {
    expect(plans.slice(0, 5)).toEqual([
      ...["stay", "goOut", "out", "comeBack", "stay"],
    ])
    expect(plans.filter((plan) => plan === "goOut")).toHaveLength(1)
    const out = states.filter((state) => guestIn(state).plan === "out")
    const minutes = minutesOf(out.at(-1)!) - minutesOf(out[0])
    expect(minutes).toBeGreaterThan(purposes.rest.lasts!.from - 2)
    expect(minutes).toBeLessThan(purposes.rest.lasts!.to + 2)
  })

  it("makes states that others take", () => {
    for (const state of states.filter((_, i) => i % 100 === 0))
      expect(stateOf(JSON.parse(JSON.stringify(state)), world)).not.toBeNull()
  })

  it("goes on past who walks in on them as they get up for it, and stands there", () => {
    const { interiorEntrance, hallwayEntrance } = world.guestRooms[ROOM]
    const door = world.rooms[ROOM].doors.find(
      ({ to }) => to.room === "hallway",
    )!
    const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
    const rising = states.find((state) => isRising(guestIn(state).doing))!
    const met = [0, 15, 20, 25, 60].map((steps) => {
      let state: GameState = {
        ...rising,
        doors: { ...rising.doors, [door.id]: true },
        players: [{ id: "ann", place: hallwayEntrance }],
      }
      for (let i = 0; guestIn(state).plan !== "out"; i += 1) {
        expect(i).toBeLessThan(HOUR * 20)
        const ann = i < steps ? { ...NO_INPUT, moveY } : NO_INPUT
        state = tick(world, state, { ann })
        expect(stateOf(state, world)).toBe(state)
      }
      // It isn't drawn again how long they go for.
      const { outing } = guestIn(rising)
      expect(guestIn(state)).toMatchObject({ outing, walked: true })
      return guestIn(state).disturbed ?? false
    })
    expect(met[0]).toBe(false)
    expect(met).toContain(true)
  })

  it("can be had again on the next day", () => {
    const { decided } = guestIn(states.at(-1)!)
    const next = untilSo(
      states.at(-1)!,
      (state) => guestIn(state).decided !== decided,
      CONFIG,
      DAY,
    ).at(-1)!
    expect(guestIn(next).walked).toBeUndefined()
  })
})

describe("a day in the inn", () => {
  /** From 8 AM to 9 PM of the first day, with nothing going wrong, and coffee for all. */
  const dayOf = (seed: number) => {
    const game = createGame(world, { seed, players: ["ann", "bob"] })
    const start = {
      ...{ ...game, mud: [], ...PILE_UP_OVER },
      mice: Object.fromEntries(
        Object.keys(game.mice).map((room) => [room, "gone" as const]),
      ),
      guests: game.guests.filter(({ wasHere }) => wasHere),
    }
    return until(world, start, (state) => minutesOf(state) >= 21 * HOUR)
  }
  const days = [1, 2, 3, 4, 5].map(dayOf)

  it("has no stretch of more than about 3 hours in their room, for who is up and well", () => {
    const longest = days.flatMap((states) =>
      // Those who check out that morning are gone soon.
      states.at(-1)!.guests.map(({ id }) => {
        let [since, most] = [Infinity, 0]
        for (const state of states) {
          const guest = state.guests.find((each) => each.id === id)!
          const now = minutesOf(state)
          const isIn = guest.plan === "stay" && !guest.abed && !guest.hungover
          if (!isIn || now % DAY < 8 * HOUR) since = Infinity
          else since = Math.min(since, now)
          if (now > since) most = Math.max(most, now - since)
        }
        return most
      }),
    )
    // They get up from bed first, and are to be back before a bedtime or an outing.
    expect(Math.max(...longest)).toBeLessThan(3 * HOUR + 45)
    const long = longest.filter((minutes) => minutes > 3 * HOUR + 5)
    expect(long.length).toBeLessThan(longest.length / 5)
  })

  it("has somebody down in the lobby in the evening on most days", () => {
    const evenings = days.map((states) =>
      states.some(
        (state) =>
          minutesOf(state) > restless.evening.from &&
          state.guests.some(({ plan }) => plan === "sit"),
      ),
    )
    expect(evenings.filter((isSo) => isSo).length).toBeGreaterThan(2)
  })

  it("brings nobody down before 7 AM on the first morning", () => {
    for (const states of days)
      for (const state of states)
        if (minutesOf(state) < 7 * HOUR)
          expect(state.guests.some(isDownstairs)).toBe(false)
  })
})
