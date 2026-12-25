import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { wayToBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { asksAt, showerSpotOf, isWaterShort } from "@/src/sim/hotWater"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, isAboutShower, isStayingOn } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { toldTo } from "@/src/sim/talking"
import { stepTroubles } from "@/src/sim/troubles"
import { isStuck } from "@/src/sim/walking"
import { roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { PRESS, withGuest } from "./states"

const { hotWater: rules } = CONFIG.troubles
const day = 2
const from = day * DAY + 18 * HOUR
const until = from + rules.lasts
const ROOMS = Object.keys(world.guestRooms)

/** An evening on which the hot water runs short in a minute, with a guest up in so many rooms. */
const before = (count: number): GameState => {
  const night = at(fridayNight(world), from - 1)
  const guests = ROOMS.slice(0, count).map((room, i): Guest => {
    const guest = night.guests.find((each) => each.room === room)!
    const { abed: _, alarm: __, hungover: ___, ...up } = guest
    void [_, __, ___]
    const { guestDestination } = world.guestRooms[room]
    const bed = wayToBed(world, night.doors, room, guestDestination, CONFIG)!
    const meter = { level: 0, at: Math.floor(from - 1) }
    return {
      ...{ ...up, id: `guest-${i}`, doing: "reading", place: bed.down },
      ...{ busyUntil: from + 10, decided: day, checksOut: day + 2 },
      tired: { ...guest.tired, ...meter, isFalling: false },
      restless: { ...guest.restless, ...meter },
      ...(guest.craving && { craving: { ...guest.craving, ...meter } }),
    }
  })
  const keys = Object.fromEntries(
    Object.keys(night.keys).map((room) => {
      const id = guests.find((guest) => guest.room === room)?.id
      return [room, id ? { kind: "guest" as const, id } : ("rack" as const)]
    }),
  )
  const troubles = { random: 1, day, water: { from, until } }
  // Nobody calls meanwhile, as who does stays in.
  const phone = { ...night.phone, day, calls: [] }
  return { ...night, guests, keys, troubles, phone, closedRooms: [] }
}

/** Every state until something is so. */
const playUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (states.length > stepsIn(rules.lasts + 120, CONFIG))
      throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, inputs(states.at(-1)!)))
  }
  return states
}
const plansOf = ({ guests }: GameState) => guests.map(({ plan }) => plan)
const areAllAsking = (state: GameState) =>
  plansOf(state).every((plan) => plan === "asks")
const inTowel = ({ shower }: Guest) => shower?.inTowel === true
const isOver = (state: GameState) =>
  minutesOf(state) > from + 5 &&
  !state.guests.some((guest) => isAboutShower(guest))

/** The state once a player beside a guest has talked to them, and given this answer. */
const answered = (start: GameState, id: string, choice: ChoiceId) => {
  const { place } = start.guests.find((guest) => guest.id === id)!
  const [ann] = start.players
  let state: GameState = { ...start, players: [{ ...ann, place }] }
  state = tick(world, state, { ann: PRESS })
  expect(state.players[0].talk?.guest).toBe(id)
  for (
    let i = 0;
    !toldTo(world, state, "ann")?.choices.includes(choice);
    i += 1
  ) {
    if (i > 400) throw new Error("They never ask")
    state = tick(world, state, {})
  }
  state = tick(world, state, { ann: { ...NO_INPUT, choice } })
  while (state.players[0].talk) state = tick(world, state, {})
  return state
}

describe("an evening on which the hot water runs short", () => {
  it("comes on some days without rain or a mouse, about as often as it says", () => {
    let state = createGame(world, { seed: 5, players: ["ann"] })
    const count = 300
    const days = Array.from({ length: count }, (_, i) => {
      const on = CONFIG.troubles.fromDay + i
      const morning = at(state, on * DAY + CONFIG.newDay + 1)
      state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
      return state.troubles
    })
    const all = days.filter(({ water }) => water)
    expect(all.length).toBeGreaterThan((0.5 * count * rules.percent) / 100)
    expect(all.length).toBeLessThan((1.5 * count * rules.percent) / 100)
    for (const { water, rain, mouseAt, day } of all) {
      expect(rain ?? mouseAt).toBeUndefined()
      expect(water!.from).toBeGreaterThanOrEqual(day * DAY + rules.begins.from)
      expect(water!.until).toBe(water!.from + rules.lasts)
    }
  })

  it("has a place to ask at, and one to shower at, for every room", () => {
    for (const room of ROOMS) {
      const asks = asksAt(world, room, CONFIG)
      const { hallwayEntrance, bathroom } = world.guestRooms[room]
      expect(roomAt(world, asks)).toBe(roomAt(world, hallwayEntrance))
      const showers = showerSpotOf(world, room, CONFIG)!
      expect(roomAt(world, showers)).toBe(bathroom)
      for (const place of [asks, showers])
        expect(isStuck(place, world.rooms[roomAt(world, place)], CONFIG)).toBe(
          false,
        )
    }
  })

  const waterStarted = (state: GameState) =>
    isWaterShort(state, CONFIG) && state.players[0].said !== undefined

  const asking = playUntil(before(4), areAllAsking).at(-1)!

  it("has everybody who is up come to their door to ask, and players know why", () => {
    for (const { room, place } of asking.guests)
      expect(place).toEqual(asksAt(world, room!, CONFIG))
    expect(stateOf(asking, world)).toBe(asking)
    const states = playUntil(before(1), waterStarted)
    expect(states.at(-1)!.players[0].said?.choice).toBe("hotWaterForTwo")
  })
  it("has who sits in the lobby come up for it, and who is to go out late ask first", () => {
    const [seat] = world.seats
    const start = withGuest(before(2), "guest-0", {
      ...{ plan: "sit", doing: "sitting", seat: seat.id, place: seat.down },
      busyUntil: until,
    })
    const later = { outing: { at: from + rules.patience + 120, lasts: 60 } }
    const both = withGuest(start, "guest-1", later)
    expect(playUntil(both, areAllAsking).length).toBeGreaterThan(1)
  })

  it("lets two shower at a time, who are told that they may", () => {
    let state = answered(asking, "guest-0", "mayShower")
    state = answered(state, "guest-1", "mayShower")
    for (const id of ["guest-2", "guest-3"])
      state = answered(state, id, "notYet")
    const both = playUntil(state, (now) =>
      plansOf(now)
        .slice(0, 2)
        .every((plan) => plan === "showers"),
    ).at(-1)!
    expect(stateOf(both, world)).toBe(both)
    const read = readSave(writeSave(both), { world })
    expect(read).toMatchObject({ ok: true, state: { guests: both.guests } })
    const back = playUntil(both, (now) =>
      plansOf(now)
        .slice(0, 2)
        .every((plan) => plan === "stay"),
    )
    for (const { guests } of back)
      expect(guests.some(({ coldShower }) => coldShower)).toBe(false)
  })

  it("has who is told to wait do so for longer than who isn't", () => {
    const told = answered(asking, "guest-0", "notYet")
    const goes = (id: string) =>
      playUntil(
        told,
        ({ guests }) => guests.find((each) => each.id === id)!.plan !== "asks",
      ).length
    expect(goes("guest-0")).toBeGreaterThan(goes("guest-1"))
    // Nor is anybody at the desk to have an answer there.
    expect(told.guests[0].answer).toBeUndefined()
  })

  it("has all come out to complain once there are too many at once", () => {
    const states = playUntil(asking, ({ guests }) =>
      guests.some(({ plan }) => plan === "gripes"),
    )
    const cold = states.at(-1)!
    const chilled = cold.guests.filter(({ coldShower }) => coldShower)
    expect(chilled.length).toBeGreaterThan(rules.atOnce)
    expect(stateOf(cold, world)).toBe(cold)
    for (const guest of chilled) {
      const was = asking.guests.find(({ id }) => id === guest.id)!
      expect(happinessOf(guest)).toBe(
        happinessOf(was) + CONFIG.stars.coldShower,
      )
    }
  })

  it("is over by itself, with everybody on with their evening, and asks nobody twice", () => {
    const states = playUntil(before(5), isOver)
    const end = states.at(-1)!
    expect(end.guests.every(isStayingOn)).toBe(true)
    // Each had a towel on for a while, and has none left.
    expect(states.some(({ guests }) => guests.some(inTowel))).toBe(true)
    const home = playUntil(
      end,
      ({ guests }) => !guests.some(({ plan }) => plan === "goUp"),
    ).at(-1)!
    const dressed = tick(world, home, {})
    expect(dressed.guests.some(inTowel)).toBe(false)
    for (let i = 0; i < states.length; i += 50)
      expect(stateOf(states[i], world)).toBe(states[i])
    const later = playUntil(end, (now) => minutesOf(now) > until)
    expect(later.some(({ guests }) => guests.some(isAboutShower))).toBe(false)
  })

  it("costs nobody anything with two guests, whatever players do", () => {
    const states = playUntil(before(2), isOver)
    expect(states.at(-1)!.guests.some(({ coldShower }) => coldShower)).toBe(
      false,
    )
  })

  it("sends who still asks as it ends back to their room, none the worse", () => {
    const late = asking
    const ends = {
      ...late,
      troubles: {
        ...late.troubles,
        water: { from, until: Math.ceil(minutesOf(late)) + 1 },
      },
    }
    const states = playUntil(ends, isOver)
    for (const { guests } of states)
      expect(guests.some(({ coldShower }) => coldShower)).toBe(false)
  })

  it("must be of its day, and not with rain", () => {
    const state = before(3)
    expect(stateOf(state, world)).toBe(state)
    const rain = { from: from - 60, until: from + 60 }
    for (const wrong of [
      { water: { from: until, until: from } },
      { water: { from: from + DAY, until: until + DAY } },
      { rain },
    ]) {
      const troubles = { ...state.troubles, ...wrong }
      expect(stateOf({ ...state, troubles }, world)).toBeNull()
    }
  })
})
