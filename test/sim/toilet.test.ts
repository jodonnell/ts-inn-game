import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { workOn } from "@/src/sim/jobs"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Want } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { askedAt } from "./heard"
import { at, DAY, HOUR, NO_TROUBLE, until } from "./saturday"
import { awakeSince, onlyResting, outOfBed } from "./tired"
import { towelsOf } from "./towelsOf"
import { dusted } from "../dusted"
import { HOLD, PRESS, guestOf, playerOf, withGuest } from "./states"

const { playerHalfSize: half } = CONFIG
const ROOM = "room-3"
const CALLER = "sleeper-room-3-1"
const CALLS = 9 * HOUR
const BATHROOM = world.guestRooms[ROOM].bathroom!
const toiletIn = (room: string) =>
  world.rooms[world.guestRooms[room].bathroom!].furniture.find(
    ({ kind }) => kind === "toilet",
  )!
/** Right in front of the toilet of a room. */
const byToilet = (room: string): Place => {
  const { x, y, width, height } = toiletIn(room)
  return { x: x + width / 2 + 1, y: y + height + half + 1 }
}
const { hallwayEntrance, interiorEntrance } = world.guestRooms[ROOM]
const { behind } = world.counter!
const BY_PHONE: Place = {
  x: middleOf(world.phone!).x,
  y: behind.y + behind.height - half - 1,
}
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const canOf = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG)

/** Everybody who stays reads in bed all day, and nothing else is to be done. */
const inn = (places: Readonly<Record<string, Place>>): GameState => {
  const game = createGame(world, { seed: 1, players: ["ann"] })
  const state: GameState = {
    ...{ ...game, mud: [], mice: { [ROOM]: "gone" }, ...dusted(world) },
    phone: { ...game.phone, day: 0 },
    guests: game.guests
      .filter(({ wasHere }) => wasHere)
      .map((guest) => ({
        ...{ ...outOfBed(onlyResting(guest)), doing: "reading" },
        busyUntil: DAY,
        ...awakeSince(8 * HOUR),
      })),
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
  }
  return at(state, CALLS - 1)
}
/** The caller has said so many steps ago that their toilet is blocked. */
const blocked = (
  places: Readonly<Record<string, Place>>,
  ago = 0,
): GameState => {
  const state = inn(places)
  const wants = { what: "toilet", since: state.step - ago } as const
  return withGuest(state, CALLER, { wants, calledAt: 0 })
}
/** Holds E for as long as there is work, and says how many steps that took. */
const unblock = (start: GameState, ids: readonly string[]) => {
  const inputs = (input: PlayerInput) =>
    Object.fromEntries(ids.map((id) => [id, input]))
  let state = step(start, inputs(PRESS))
  let steps = 1
  for (; guestOf(state, CALLER).wants; steps += 1) {
    if (steps > 60 * CONFIG.stepsPerSecond) throw new Error("It never ends")
    state = step(state, inputs(HOLD))
  }
  return { state, steps }
}

describe("a call about a blocked toilet", () => {
  const start = inn({ ann: BY_PHONE })
  const calls = [{ at: CALLS, by: CALLER, what: "toilet" }] as const
  const ringing = until(
    world,
    { ...start, phone: { ...start.phone, calls } },
    ({ phone }) => phone.rings !== undefined,
  ).at(-1)!

  it("says so, and is kept from then on", () => {
    let state = step(ringing, { ann: PRESS })
    const { line, since } = playerOf(state).talk!
    expect(line).toBe("saysToiletBlocked")
    while (state.step < askedAt(line, since)) state = step(state)
    expect(guestOf(state, CALLER).wants).toEqual({
      what: "toilet",
      since: state.step,
    })
    expect(state.phone.last).toBe("toilet")
  })

  it("is about the same again if nobody took it", () => {
    const again = until(
      world,
      until(world, ringing, ({ phone }) => !phone.rings).at(-1)!,
      ({ phone }) => phone.rings !== undefined,
      { inputs: () => ({}) },
    ).at(-1)!
    expect(again.phone.calls).toMatchObject([{ by: CALLER, what: "toilet" }])
  })
})

describe("what a guest calls about", () => {
  /** What the next call is about, which nobody has settled yet. */
  const nextAfter = (
    last: Want,
    random: number,
    change: Partial<GameState> = {},
  ) => {
    const start = inn({ ann: hallwayEntrance })
    const phone = { ...start.phone, random, last, calls: [{ at: CALLS }] }
    const ringing = until(
      world,
      { ...start, phone, ...change },
      ({ phone: { rings } }) => rings !== undefined,
    ).at(-1)!
    return ringing.phone.calls[0].what
  }

  it("is no toilet for as long as a plumber has made them sound", () => {
    const seeds = Array.from({ length: 30 }, (_, i) => i)
    const asked = (soundUntil: number) =>
      seeds.map((random) =>
        nextAfter("towel", random, {
          troubles: { ...NO_TROUBLE.troubles, soundUntil },
        }),
      )
    expect(asked(1000)).not.toContain("toilet")
    expect(asked(0)).toContain("toilet")
  })

  it("is never what the last one was about", () => {
    for (const last of ["towel", "toilet"] as const)
      for (const random of [1, 2, 3, 4, 5]) {
        const next = nextAfter(last, random)
        expect(next).toBeDefined()
        expect(next).not.toBe(last)
      }
  })
})

describe("a blocked toilet", () => {
  it("is work in the bathroom of who called, and in no other", () => {
    expect(roomAt(world, byToilet(ROOM))).toBe(BATHROOM)
    const places = { ann: byToilet(ROOM), bob: byToilet("room-1") }
    const state = blocked(places)
    const { x, y, width, height } = toiletIn(ROOM)
    expect(canOf(state).hold).toMatchObject({
      ...{ type: "toilet", x, y, width, height, work: 0 },
    })
    expect(canOf(state, "bob").hold).toBeNull()
    expect(canOf(inn(places)).hold).toBeNull()
  })

  it("is unblocked by holding E, and they are thankful", () => {
    const start = blocked({ ann: byToilet(ROOM) })
    const { state, steps } = unblock(start, ["ann"])
    expect(steps).toBeGreaterThanOrEqual(CONFIG.toilet.workSteps)
    expect(guestOf(state, CALLER).says?.line).toBe("toiletWorks")
    expect(canOf(state).hold).toBeNull()
    expect(guestOf(state, CALLER).lateWish).toBeUndefined()
    // That is said once.
    let later = state
    for (let i = 0; i < 10 * CONFIG.stepsPerSecond; i += 1) later = step(later)
    expect(guestOf(later, CALLER).says).toBeUndefined()
  })

  it("takes two half as long", () => {
    const place = byToilet(ROOM)
    const alone = unblock(blocked({ ann: place }), ["ann"]).steps
    const both = unblock(blocked({ ann: place, bob: place }), ["ann", "bob"])
    expect(both.steps).toBeLessThan(alone * 0.6)
  })

  it("takes half as long with a proper plunger, for whoever does it", () => {
    const place = byToilet(ROOM)
    const plain = blocked({ ann: place, bob: place })
    const state: GameState = { ...plain, innOwns: ["properPlunger"] }
    for (const ids of [["ann"], ["bob"], ["ann", "bob"]]) {
      const before = unblock(plain, ids).steps
      const { steps, state: after } = unblock(state, ids)
      expect(steps).toBe(Math.ceil(before / 2))
      expect(stateOf(after, world)).toBe(after)
    }
  })

  it("is forgotten bit by bit while nobody works on it", () => {
    let state = step(blocked({ ann: byToilet(ROOM) }), { ann: PRESS })
    for (let i = 0; i < 20; i += 1) state = step(state, { ann: HOLD })
    const { work = 0 } = guestOf(state, CALLER).wants!
    expect(work).toBeGreaterThan(1)
    expect(guestOf(step(state), CALLER).wants?.work).toBe(work - 1)
  })

  it("isn't helped by a towel", () => {
    const start = blocked({ ann: interiorEntrance })
    const state = { ...start, towels: towelsOf("ann") }
    const bed = world.rooms[ROOM].fixtures.find(({ type }) => type === "bed")!
    const place = { x: bed.x - half - 1, y: middleOf(bed).y }
    const byBed = { ...state, players: [{ id: "ann", place }] }
    expect(canOf(byBed).tap?.kind).toBe("putDown")
  })

  it("has them expect whoever comes in, with empty hands too", () => {
    const door = world.rooms[ROOM].doors.find(
      ({ to }) => to.room === roomAt(world, hallwayEntrance),
    )!
    const start = blocked({ ann: hallwayEntrance })
    const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
    let state: GameState = {
      ...{ ...start, doors: { ...start.doors, [door.id]: true } },
    }
    while (roomAt(world, playerOf(state).place) !== ROOM)
      state = step(state, { ann: { ...NO_INPUT, moveY } })
    expect(guestOf(state, CALLER).disturbed).toBeUndefined()
    expect(guestOf(state, CALLER).doing).toBe("reading")
  })

  it("costs them happiness once it has taken too long, and cooler thanks", () => {
    const late = stepsIn(CONFIG.phone.lateAfter, CONFIG)
    const start = step(blocked({ ann: byToilet(ROOM) }, late))
    expect(guestOf(start, CALLER).lateWish).toBe(true)
    const { state } = unblock(start, ["ann"])
    expect(guestOf(state, CALLER).says?.line).toBe("toiletWorksLate")
  })

  it("goes on from a save in the middle of the work", () => {
    let state = step(blocked({ ann: byToilet(ROOM) }), { ann: PRESS })
    for (let i = 0; i < 20; i += 1) state = step(state, { ann: HOLD })
    const read = readSave(writeSave(state), { world })
    if (!read.ok) throw new Error("It can't be read")
    expect(read.state).toEqual(state)
  })
})

it("is so far along as it has been worked on, for its bar to fill", () => {
  const start = blocked({ ann: byToilet(ROOM) })
  let state = step(start, { ann: PRESS })
  const { id } = canOf(state).hold!
  expect(workOn(state, id)).toBe(1)
  for (let i = 0; i < 9; i += 1) state = step(state, { ann: HOLD })
  expect(workOn(state, id)).toBe(10)
})
