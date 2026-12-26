import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { envyOf, isNextDoor } from "@/src/sim/envy"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest, Want } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { DIALOGUE } from "@/src/sim/dialogue"
import { middleOf } from "@/src/sim/world"
import { guestIn, morning, NEVER, untilSo } from "./downstairs"
import { askedAt } from "./heard"
import { at, HOUR, minutesOf, NOBODY_COMES } from "./saturday"
import { PRESS, playerOf } from "./states"
import { asleepSince } from "./tired"

const { envy: rules } = CONFIG.troubles
const ROOMS = Object.keys(world.guestRooms)
const NOON = 12 * HOUR
/** Next door to two others. */
const ROOM = "room-3"
/** Those that somebody has from the start. */
const TAKEN = ROOMS.filter((room) =>
  morning({ rooms: ROOMS }).guests.some((guest) => guest.room === room),
)
const nextDoorTo = (room: string) =>
  TAKEN.filter((other) => isNextDoor(world, room, other, CONFIG))
const NEXT = nextDoorTo(ROOM)
const PHONE = middleOf(world.phone!)
const AT_PHONE = {
  x: PHONE.x,
  y: world.counter!.front.y + CONFIG.playerHalfSize + 1,
}
/** Somebody who drinks coffee, but wants none for now. */
const drinks: Partial<Guest> = {
  craving: { level: 0, at: NOON, rises: CONFIG.coffee.rises.from },
}
const changed = (
  state: GameState,
  room: string,
  change: (guest: Guest) => Guest,
): GameState => ({
  ...state,
  guests: state.guests.map((each) =>
    each.room === room ? change(each) : each,
  ),
})
/** Everybody is up in their room at noon, on a day on which they envy each other. */
const inn = (rooms: readonly string[] = ROOMS): GameState => ({
  ...morning({
    ...{ rooms, minutes: NOON, change: drinks },
    players: { ann: AT_PHONE },
  }),
  ...NOBODY_COMES,
  troubles: { random: 1, day: 0, due: [], seen: [], envy: {} },
})
const step = (state: GameState, inputs = {}) =>
  tick(world, state, inputs, NEVER)
const wanting = (state: GameState, room: string) =>
  changed(state, room, (guest) => ({
    ...guest,
    ...{ wants: { what: "coffee", since: state.step }, calledAt: NOON },
  }))
/** The step in which somebody in this room is brought a coffee. */
const served = (
  state: GameState,
  room = ROOM,
  /** What they want then, if anything. */
  next?: Want,
): GameState => {
  const bed = world.guestRooms[room]
  const ann = playerOf(state)
  const at = guestIn(wanting(state, room), room)
  const there = {
    ...wanting(state, room),
    players: [{ ...ann, place: at.place }],
    cups: { "cup-1": { kind: "carried", by: "ann" } as const },
  }
  const now = step(there, { ann: PRESS })
  expect(guestIn(now, room).wants?.what).toBe(next)
  expect(bed).toBeDefined()
  return { ...now, players: [ann] }
}
const envious = ({ phone, guests }: GameState) =>
  phone.calls
    .filter(({ envies }) => envies !== undefined)
    .map(({ by }) => guests.find(({ id }) => id === by)!.room!)
const isRinging = ({ phone }: GameState) => phone.rings !== undefined
const pressed = (state: GameState) => step(state, { ann: PRESS })

describe("a coffee that is brought to a guest", () => {
  it("has every guest next door who is up ring for one, within the hour", () => {
    expect(NEXT.length).toBeGreaterThan(1)
    const now = served(inn())
    expect(envious(now).toSorted()).toEqual(NEXT.toSorted())
    for (const { at, what, envies } of now.phone.calls) {
      expect({ what, envies }).toEqual({ what: "coffee", envies: ROOM })
      expect(at - NOON).toBeGreaterThanOrEqual(rules.rings.from)
      expect(at - NOON).toBeLessThan(rules.rings.to)
    }
    expect(stateOf(now, world)).toBe(now)
    const rings = untilSo(now, isRinging, NEVER).at(-1)!
    expect(minutesOf(rings) - NOON).toBeLessThan(HOUR + 1)
  })

  it("goes unnoticed by who sleeps, is out, or lives further away", () => {
    const [near, other] = NEXT
    const asleep = changed(inn(), near, (guest) => ({
      ...guest,
      ...asleepSince(NOON - HOUR),
    }))
    const out = changed(asleep, other, ({ doing: _, ...guest }) => {
      void _
      return { ...guest, plan: "out", place: world.wayOut! }
    })
    const now = served(out)
    expect(envious(now)).toEqual(
      NEXT.filter((room) => room !== near && room !== other),
    )
  })

  it("is envied also by who never drinks any", () => {
    const [near] = NEXT
    const start = changed(
      inn([ROOM, near]),
      near,
      ({ craving: _, ...guest }) => {
        void _
        return guest
      },
    )
    const now = served(start)
    expect(envious(now)).toEqual([near])
    const rings = untilSo(now, isRinging, NEVER).at(-1)!
    expect(rings.phone.calls[0]).toMatchObject({ what: "coffee" })
  })

  it("is envied by who wants something else, who rings once they have that", () => {
    const [near] = NEXT
    const start = inn([ROOM, near])
    const wants = { what: "towel", since: start.step } as const
    const now = served(changed(start, near, (guest) => ({ ...guest, wants })))
    expect(envious(now)).toEqual([near])
    let later = now
    while (minutesOf(later) < NOON + HOUR) later = step(later)
    expect(isRinging(later)).toBe(false)
    const content = changed(later, near, ({ wants: _, ...guest }) => {
      void _
      return guest
    })
    const { calls, rings } = step(content).phone
    expect(calls.map(({ by }) => by)).toEqual([rings?.by])
  })

  it("is envied by who sits in the lobby, who rings once they are up again", () => {
    const [near] = NEXT
    const start = changed(inn([ROOM, near]), near, (guest) => ({
      ...{ ...guest, plan: "sit", doing: "sitting", seat: world.seats[0].id },
      ...{ place: world.seats[0].down, busyUntil: NOON + 20 },
    }))
    const now = served(start)
    expect(envious(now)).toEqual([near])
    const rings = untilSo(now, isRinging, NEVER).at(-1)!
    expect(guestIn(rings, near).plan).toBe("stay")
  })

  it("isn't envied by the night porter, who never rings", () => {
    const [near] = NEXT
    const start = changed(inn([ROOM, near]), near, (guest) => ({
      ...{ ...guest, named: "edgar", look: CONFIG.named.edgar.look! },
    }))
    expect(envious(served(start))).toEqual([])
  })

  it("is envied also if its guest was promised something else besides", () => {
    const promised = changed(inn(), ROOM, (guest) => ({
      ...{ ...guest, promised: "towel" },
    }))
    const bed = served(promised, ROOM, "towel")
    expect(envious(bed).toSorted()).toEqual(NEXT.toSorted())
  })

  it("goes unnoticed on any other day, and before it is time", () => {
    const { envy: _, ...troubles } = inn().troubles
    void _
    expect(envious(served({ ...inn(), troubles }))).toEqual([])
    const early = {
      ...{ ...troubles, seen: ["coffee-envy"] },
      due: [{ id: "coffee-envy", at: NOON + HOUR }],
    }
    expect(envious(served({ ...inn(), troubles: early }))).toEqual([])
  })

  it("is what they say on the phone, though the last call was for one too", () => {
    const start = served(inn([ROOM, NEXT[0]]))
    const again = {
      ...start,
      phone: { ...start.phone, last: "coffee" as const },
    }
    const taken = pressed(untilSo(again, isRinging, NEVER).at(-1)!)
    const { line, since } = playerOf(taken).talk!
    expect(line).toBe("enviesCoffee")
    expect(envyOf(taken, NEXT[0])).toBe(ROOM)
    let now = taken
    while (now.step < askedAt(line, since)) now = step(now)
    expect(guestIn(now, NEXT[0]).wants?.what).toBe("coffee")
    const [{ id: choice, next }] = DIALOGUE[line].choices
    const answered = step(now, { ann: { ...NO_INPUT, choice } })
    expect(playerOf(answered).talk?.line).toBe(next)
  })

  it("costs a star if nobody ever takes the call, once they give up", () => {
    const start = served(inn([ROOM, NEXT[0]]))
    const states = untilSo(
      start,
      ({ phone }) => phone.calls.length === 0,
      NEVER,
      7 * HOUR,
    )
    const [rang, over] = [states.at(-2)!, states.at(-1)!]
    const rings = states.filter(
      (state, i) => i > 0 && isRinging(state) && !isRinging(states[i - 1]),
    )
    expect(rings).toHaveLength(CONFIG.phone.tries)
    expect(guestIn(rang, NEXT[0]).leftOut).toBeUndefined()
    const guest = guestIn(over, NEXT[0])
    expect(guest.leftOut).toBe(true)
    expect(stayOf(guest)?.reasons).toContain("leftOut")
    expect(happinessOf(guest) - happinessOf(guestIn(rang, NEXT[0]))).toBe(
      CONFIG.stars.leftOut,
    )
    expect(CONFIG.stars.leftOut).toBeLessThan(0)
    expect(stateOf(over, world)).toBe(over)
    expect(guestIn(over, ROOM).leftOut).toBeUndefined()
  })

  it("costs nothing if nobody takes the call with which it begins", () => {
    const start = untilSo(inn([ROOM, NEXT[0]]), isRinging, NEVER).at(-1)!
    const over = untilSo(
      start,
      ({ phone }) => phone.calls.length === 0,
      NEVER,
      7 * HOUR,
    ).at(-1)!
    expect(over.guests.some(({ leftOut }) => leftOut)).toBe(false)
  })

  it("goes from room to room no more than three times in a row, and to none twice", () => {
    let state = inn()
    // Not next door to all others, for it to go further
    const first = TAKEN.find(
      (room) => nextDoorTo(room).length < TAKEN.length - 1,
    )!
    let row = [first]
    const had = new Set<string>(row)
    for (let i = 0; row.length > 0; i += 1) {
      expect(i).toBeLessThanOrEqual(rules.inRow)
      const next: string[] = []
      for (const room of row) {
        state = served(state, room)
        const rang = envious(state)
        for (const each of rang) expect(had.has(each)).toBe(false)
        rang.forEach((each) => had.add(each))
        next.push(...rang)
        // As if each had been answered
        state = { ...state, phone: { ...state.phone, calls: [] } }
      }
      row = next
    }
    expect(had.size).toBeGreaterThan(1 + nextDoorTo(first).length)
    expect(rules.inRow).toBe(3)
  })

  it("stops after so many in a row", () => {
    const start = inn()
    // It has been round all others already.
    const others = ROOMS.filter((room) => room !== ROOM && room !== NEXT[0])
    const chain = [ROOM, ...others].slice(0, rules.inRow + 1)
    expect(chain).toHaveLength(rules.inRow + 1)
    const rooms = Object.fromEntries(
      chain.map((room, i) => [room, chain[i + 1] ?? null]),
    )
    const troubles = { ...start.troubles, envy: rooms }
    const now = served({ ...start, troubles })
    expect(envious(now)).toEqual([])
  })
})

describe("a day on which guests envy each other", () => {
  /** Nobody has had a coffee yet. */
  const callOf = ({ phone }: GameState) => phone.calls[0]
  const roomOf = (state: GameState) =>
    state.guests.find(({ id }) => id === callOf(state).by)!.room!

  it("begins with one who rings for a coffee, with somebody up next door", () => {
    const start = { ...inn([ROOM, NEXT[0]]) }
    const last = {
      ...start,
      phone: { ...start.phone, last: "coffee" } as const,
    }
    // As soon as they have put down what they do
    const now = untilSo(last, isRinging, NEVER).at(-1)!
    expect(minutesOf(now) - NOON).toBeLessThan(HOUR / 4)
    expect(now.phone.rings?.by).toBe(callOf(now).by)
    expect(callOf(now)).toMatchObject({ what: "coffee" })
    expect(callOf(now).envies).toBeUndefined()
    expect(now.troubles.envy).toEqual({ [roomOf(now)]: null })
    expect(stateOf(now, world)).toBe(now)
    // Once, also if nobody hears them out
    const quiet = { ...now, phone: { ...start.phone, calls: [] } }
    expect(step(step(quiet)).phone.calls).toEqual([])
    const taken = pressed(now)
    expect(playerOf(taken).talk?.line).toBe("asksForCoffee")
  })

  it("waits for that until somebody is up next door, but not for ever", () => {
    const calls = (state: GameState) => {
      let now = state
      while (minutesOf(now) < minutesOf(state) + HOUR / 4) now = step(now)
      return now.phone.calls
    }
    expect(calls(inn([ROOM]))).toEqual([])
    const start = inn([ROOM, NEXT[0]])
    const late = at(start, rules.until)
    expect(calls(late)).toEqual([])
    const { envy: _, ...troubles } = start.troubles
    void _
    const before = { ...start, troubles }
    expect(calls(before)).toEqual([])
  })

  it("doesn't need that if somebody has been brought one already", () => {
    const now = served(inn())
    expect(now.phone.calls.every(({ envies }) => envies)).toBe(true)
  })
})

describe("the state of who envies whom", () => {
  it("is kept by a save", () => {
    const now = served(inn())
    expect(now.troubles.envy).toMatchObject({ [ROOM]: null })
    expect(readSave(writeSave(now), { world })).toMatchObject({
      ok: true,
      state: { troubles: now.troubles, phone: now.phone },
    })
  })

  it("is refused if it goes round in a circle or too far", () => {
    const start = inn()
    const [near] = NEXT
    const of = (envy: unknown) => ({
      ...start,
      troubles: { ...start.troubles, envy },
    })
    const fine = of({ [ROOM]: null, [near]: ROOM })
    expect(stateOf(fine, world)).toBe(fine)
    const long = Object.fromEntries(
      ROOMS.map((room, i) => [room, ROOMS[i + 1] ?? null]),
    )
    for (const wrong of [
      { [near]: ROOM },
      { lobby: null },
      { [near]: ROOM, [ROOM]: near },
      long,
    ])
      expect(stateOf(of(wrong), world)).toBeNull()
  })

  it("has only calls for a coffee envy anybody", () => {
    const now = served(inn())
    const [call, ...calls] = now.phone.calls
    const wrong = { ...call, what: "towel" }
    const phone = { ...now.phone, calls: [wrong, ...calls] }
    expect(stateOf({ ...now, phone }, world)).toBeNull()
  })
})
