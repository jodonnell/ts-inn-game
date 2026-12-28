import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { hasDined, isAtDinner, serveDinner } from "@/src/sim/dinner"
import { menuWith } from "@/src/sim/menu"
import { innWorld as world } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import { happinessOf, stayOf } from "@/src/sim/stays"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { at, HOUR, minutesOf } from "./saturday"
import { asleepSince } from "./tired"
import { guestIn, morning, NEVER, untilSo } from "./downstairs"

/* A hot dinner in the lobby, for all who are in. Whether there is one isn't said here. */

const ROOMS = ["room-1", "room-2", "room-4"]
const START = 18.5 * HOUR
const { lasts, liftsFor } = CONFIG.dinner
const evening = (change: Parameters<typeof morning>[0] = {}) =>
  morning({ rooms: ROOMS, minutes: START, ...change })
const config = NEVER
const isOver = (state: GameState) => minutesOf(state) >= START + lasts + 1

describe("dinner", () => {
  const states = untilSo(
    serveDinner(evening(), config),
    (state) =>
      isOver(state) && state.guests.every(({ plan }) => plan === "stay"),
    config,
  )
  const middle = states.find((state) => minutesOf(state) >= START + lasts / 2)!

  it("has all who are up in their rooms come down, each to a place of their own", () => {
    expect(middle.guests).toHaveLength(ROOMS.length)
    for (const guest of middle.guests) {
      expect(["sit", "stand"]).toContain(guest.plan)
      expect(isAtDinner(world, middle, guest, config)).toBe(true)
      expect(seatWith(world, guest.seat)?.down).toEqual(guest.place)
    }
    const seats = middle.guests.map(({ seat }) => seat)
    expect(new Set(seats).size).toBe(seats.length)
  })

  it("has them stay until it is over, and go back up", () => {
    const last = states.findLast((state) => minutesOf(state) < START + lasts)!
    for (const guest of last.guests)
      expect(isAtDinner(world, last, guest, config)).toBe(true)
    const end = states.at(-1)!
    for (const guest of end.guests)
      expect(isAtDinner(world, end, guest, config)).toBe(false)
  })

  it("lifts their mood for a day, and no longer", () => {
    const [before, after] = [states[0], states.at(-1)!].map((state) =>
      guestIn(state),
    )
    expect(stayOf(after)?.reasons).toContain("hotDinner")
    expect(happinessOf(after)).toBe(happinessOf(before) + 1)
    const later = (minutes: number) =>
      tick(
        world,
        at(states.at(-1)!, START + minutes),
        {},
        config,
      ).guests.filter(({ room }) => room !== null && ROOMS.includes(room))
    expect(later(liftsFor - 60).every(hasDined)).toBe(true)
    expect(later(liftsFor + lasts).some(hasDined)).toBe(false)
  })

  it("leaves who waits for a towel in their room until they have it", () => {
    const start = evening()
    const [first, ...others] = start.guests
    const wants = { what: "towel", since: start.step } as const
    const waiting = { ...first, wants }
    const served = serveDinner(
      { ...start, guests: [waiting, ...others] },
      config,
    )
    const at = (state: GameState) => guestIn(state, first.room!)
    let state: GameState = served
    for (let i = 0; i < 100; i += 1) state = tick(world, state, {}, config)
    expect(at(state).wants).toBeDefined()
    expect(at(state).plan).toBe("stay")
    expect(at(state).seat).toBeUndefined()
  })

  it("is all right as it goes on", () => {
    for (const state of [states[0], middle, states.at(-1)!])
      expect(stateOf(JSON.parse(JSON.stringify(state)), world)).not.toBeNull()
  })

  it("has who sits in the lobby already stay for it", () => {
    const start = evening()
    const [seat] = world.seats
    const guests = start.guests.map((guest, i) =>
      i > 0
        ? guest
        : {
            ...guest,
            ...({ plan: "sit", doing: "sitting" } as const),
            ...{ seat: seat.id, place: seat.down, busyUntil: START + 3 },
          },
    )
    const all = untilSo(
      serveDinner({ ...start, guests }, config),
      isOver,
      config,
    )
    const near = all.find((state) => minutesOf(state) >= START + lasts - 5)!
    expect(near.guests[0].plan).toBe("sit")
    expect(hasDined(near.guests[0])).toBe(true)
  })

  it("has who meant to go out go afterwards, or not at all if that is too late", () => {
    const start = evening()
    const goingOut = (lasts: number) => {
      const outing = { at: START + 10, lasts }
      const guests = start.guests.map((guest) => ({
        ...guest,
        ...{ outing, decided: 0 },
      }))
      const all = untilSo(
        serveDinner({ ...start, guests }, config),
        isOver,
        config,
      )
      const near = all.find((state) => minutesOf(state) >= START + 45)!
      expect(isAtDinner(world, near, near.guests[0], config)).toBe(true)
      return near.guests[0].outing
    }
    const later = goingOut(5 * HOUR)!
    expect(later.at).toBeGreaterThan(START + lasts)
    expect(later.at + later.lasts).toBe(START + 10 + 5 * HOUR)
    expect(goingOut(HOUR)).toBeUndefined()
  })

  it("has who ordered supper to their room come down and eat with the others", () => {
    const start = evening()
    const kitchen = { opensOn: 0, menu: menuWith(["soup"], 0) }
    const breakfast = { what: ["soup" as const], by: START + 90 }
    const guests = start.guests.map((guest) => ({ ...guest, breakfast }))
    const all = untilSo(
      serveDinner({ ...start, kitchen, guests }, config),
      isOver,
      config,
    )
    const near = all.find((state) => minutesOf(state) >= START + 45)!
    for (const guest of near.guests) {
      expect(isAtDinner(world, near, guest, config)).toBe(true)
      expect(guest.breakfast).toBeUndefined()
      expect(stayOf(guest)?.reasons ?? []).not.toContain("breakfastNever")
    }
  })

  it("wakes nobody", () => {
    const start = evening()
    const guests = start.guests.map((guest) => ({
      ...guest,
      ...asleepSince(START - HOUR),
    }))
    const next = Array.from({ length: 40 }).reduce<GameState>(
      (now) => tick(world, now, {}, config),
      serveDinner({ ...start, guests }, config),
    )
    for (const guest of next.guests) expect(guest.plan).toBe("stay")
  })
})

describe("what there is for dinner", () => {
  const next = (state: GameState, what?: "soup" | "feast") =>
    untilSo(
      serveDinner(state, config, false, what),
      (now) => (now.dinner?.until ?? 0) + 1 <= minutesOf(now),
      config,
    ).at(-1)!
  const [none, soup, usual, feast] = [
    evening(),
    next(evening(), "soup"),
    next(evening()),
    next(evening(), "feast"),
  ]
  const reasonsOf = (state: GameState) => stayOf(guestIn(state))?.reasons ?? []
  const happiness = (state: GameState) => happinessOf(guestIn(state))
  const after = (state: GameState, minutes: number) =>
    tick(world, at(state, START + minutes), {}, config)

  it("is a let-down if it is soup, but bothers nobody", () => {
    expect(hasDined(guestIn(soup))).toBe(true)
    expect(happiness(soup)).toBe(happiness(none))
    expect(reasonsOf(soup)).not.toContain("hotDinner")
  })

  it("makes them happier than ever if it is a feast", () => {
    expect(reasonsOf(feast)).toContain("feast")
    expect(reasonsOf(feast)).not.toContain("hotDinner")
    expect(happiness(feast)).toBeGreaterThan(happiness(usual))
  })

  it("has them think of a feast for longer, whatever there is on the next day", () => {
    const start = evening()
    const feasted = START - 24 * HOUR + 10
    const guests = start.guests.map((guest) => ({
      ...guest,
      ...{ dined: feasted, feasted },
    }))
    expect(reasonsOf(after(usual, liftsFor + lasts))).not.toContain("hotDinner")
    expect(reasonsOf(after(feast, liftsFor + lasts))).toContain("feast")
    expect(reasonsOf(next({ ...start, guests }, "soup"))).toContain("feast")
    const later = after(feast, CONFIG.dinner.feastLiftsFor + lasts)
    expect(reasonsOf(later)).not.toContain("feast")
    expect(hasDined(guestIn(later))).toBe(false)
  })

  it("has them forget the soup once there is something better", () => {
    const yesterday = START - 24 * HOUR + 10
    const start = evening()
    const guests = start.guests.map((guest) => ({
      ...guest,
      ...{ dined: yesterday, hadSoup: true as const },
    }))
    expect(reasonsOf(next({ ...start, guests }))).toContain("hotDinner")
  })

  it("is all right in a saved game", () => {
    for (const state of [soup, usual, feast])
      expect(stateOf(JSON.parse(JSON.stringify(state)), world)).not.toBeNull()
    const odd = { ...soup, dinner: { ...soup.dinner!, what: "cake" } }
    expect(stateOf(JSON.parse(JSON.stringify(odd)), world)).toBeNull()
  })
})
