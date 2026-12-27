import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep, wayToBed, wayToDesk } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest, type Player } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { bedtimeOf } from "@/src/sim/meters"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, HOUR, minutesOf, UP_ALL_NIGHT } from "./saturday"
import { towelsOf } from "./towelsOf"
import { asleepSince, awakeSince, outOfBed } from "./tired"
import { isSaidBy } from "@/src/sim/speech"
import { guestOf, withGuest } from "./states"
import { busyMorning } from "./busyMorning"

const ROOM = "room-3"
const ID = "pat"
const { hallwayEntrance, interiorEntrance, guestDestination, bathroom } =
  world.guestRooms[ROOM]
const FAR = world.guestRooms["room-5"].hallwayEntrance
const IN = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
const OUT = -IN as -1 | 1
const DOOR = world.rooms[ROOM].doors.find(({ to }) => to.room === "hallway")!
const SECOND = CONFIG.stepsPerSecond

const game = busyMorning(world, { seed: 1, players: ["ann"] })
const BED = wayToBed(world, game.doors, ROOM, guestDestination, CONFIG)!
const DESK = wayToDesk(world, ROOM)!
const IN_BED = { doing: "reading", place: BED.down } as const
const AT_DESK = { doing: "working", place: DESK.down } as const

type Places = Readonly<Record<string, Place>>

/** By day, with only this guest there, in for as long as nothing calls them. */
const gameWith = (
  places: Places,
  change: Partial<Guest> = IN_BED,
  minutes = 12 * HOUR,
): GameState => {
  const { doing: _, ...sleeper } = game.guests.find(
    ({ room }) => room === ROOM,
  )!
  void _
  const guest: Guest = {
    ...{ ...outOfBed(sleeper), id: ID, plan: "stay", place: guestDestination },
    ...{ cameOn: 0, checksOut: 2, busyUntil: minutes + 3 * HOUR },
    ...awakeSince(minutes),
    ...change,
  }
  return {
    ...at(game, minutes),
    ...{ guests: [guest], mud: [] },
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    mice: { ...game.mice, [ROOM]: "gone" },
    doors: { ...game.doors, [DOOR.id]: true },
    // No call comes unless a test wants one.
    phone: { ...game.phone, day: 0, calls: [] },
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [
        room,
        room === ROOM ? { kind: "guest", id: ID } : "rack",
      ]),
    ),
  }
}

const withPlayer = (
  state: GameState,
  id: string,
  change: Partial<Player>,
): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === id ? { ...each, ...change } : each,
  ),
})
const isIn = (state: GameState, id: string, room = ROOM) =>
  roomAt(world, state.players.find((each) => each.id === id)!.place) === room

const run = (state: GameState, steps: number, inputs: Inputs = {}) => {
  let now = state
  for (let i = 0; i < steps; i += 1)
    now = tick(world, now, inputs, UP_ALL_NIGHT)
  return now
}
/** The game as these players have just gone through the door. */
const walk = (state: GameState, moveY: -1 | 1, ids: readonly string[]) => {
  const isThere = (now: GameState) =>
    ids.every((id) => isIn(now, id) === (moveY === IN))
  let now = state
  for (let i = 0; !isThere(now); i += 1) {
    if (i > 5 * SECOND) throw new Error("They don't get there")
    const going = ids.filter((id) => isIn(now, id) !== (moveY === IN))
    now = frozenTick(
      world,
      now,
      Object.fromEntries(going.map((id) => [id, { ...NO_INPUT, moveY }])),
      UP_ALL_NIGHT,
    )
  }
  return now
}
const enter = (state: GameState, ...ids: string[]) =>
  walk(state, IN, ids.length > 0 ? ids : ["ann"])
const leave = (state: GameState, ...ids: string[]) =>
  walk(state, OUT, ids.length > 0 ? ids : ["ann"])
/** Every state from this one to the first of which this is so. */
const statesUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  most = 60 * SECOND,
) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (states.length > most) throw new Error("It never comes to that")
    states.push(tick(world, states.at(-1)!, {}, UP_ALL_NIGHT))
  }
  return states
}

const OUTBURSTS: readonly LineId[] = [
  ...(["whatAreYouDoing", "comeBackLater"] as const),
  ...(["dontYouKnock", "doYouMind"] as const),
]
const isUpset = ({ doing }: Guest) =>
  typeof doing === "object" && "upset" in doing
/** Whether they have begun to shout at who has come in, in just this step. */
const burstsOut = (state: GameState) => {
  const { says } = guestOf(state, ID)
  return says?.since === state.step && OUTBURSTS.includes(says.line)
}
const CALM = stepsIn(CONFIG.backToSleepMinutes, CONFIG)

const RISING = { rises: 5, from: "bed", then: "toDesk" } as const
const MIDWAY: Place = {
  x: Math.round((BED.beside.x + DESK.beside.x) / 2),
  y: BED.beside.y,
}
const PLACES: readonly [string, Partial<Guest>][] = [
  ["reads in bed", IN_BED],
  ["works at their desk", AT_DESK],
  ["gets up from bed", { ...IN_BED, doing: RISING }],
  [
    "gets up from their desk",
    { ...AT_DESK, doing: { rises: 5, from: "desk", then: "toBed" } },
  ],
  ["walks to their desk", { doing: "toDesk", place: MIDWAY }],
  ["walks to bed", { doing: "toBed", place: MIDWAY }],
  ["goes to bed there for the first time", { place: MIDWAY }],
]

describe.each(PLACES)("a guest who %s as a player comes in", (_, change) => {
  // From just outside, so that they are still at it
  const outside = gameWith({ ann: hallwayEntrance, bob: FAR }, change)
  const near = run(outside, 6, { ann: { ...NO_INPUT, moveY: IN } })
  const { guests } = gameWith({}, change)
  const inside = enter({ ...near, guests })

  it("shouts at them at once, up where they were", () => {
    const guest = guestOf(inside, ID)
    expect(burstsOut(inside)).toBe(true)
    expect(DIALOGUE[guest.says!.line].isShouted).toBe(true)
    expect(isUpset(guest)).toBe(true)
    expect(guestOf(run(inside, 3 * SECOND), ID).place).toEqual(guest.place)
    expect(guest.woken).toBeUndefined()
  })

  it("goes on with what they did soon after everyone has left", () => {
    const gone = leave(inside)
    const calm = run(gone, CALM)
    const guest = guestOf(calm, ID)
    expect(isUpset(guest)).toBe(false)
    expect(guest.says).toBeUndefined()
    const { doing } = change
    if (typeof doing === "string" && !doing.startsWith("to"))
      expect(guest.doing).toBe(doing)
    // And whoever is on the way gets there.
    const end = guestOf(run(calm, 10 * SECOND), ID).doing
    const goes =
      typeof doing === "object" && "then" in doing ? doing.then : doing
    const isForDesk = goes === "toDesk" || goes === "working"
    expect(end).toBe(isForDesk ? "working" : "reading")
  })

  it("makes a state that others take, and that is saved as it is", () => {
    for (const state of [inside, run(leave(inside), 10)]) {
      expect(isUpset(guestOf(state, ID))).toBe(true)
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state))
      if (!read.ok) throw new Error(read.problem)
      expect(read.state).toEqual(state)
      expect(run(read.state, 2 * CALM)).toEqual(run(state, 2 * CALM))
    }
  })
})

describe("a guest whom somebody walks in on", () => {
  const start = gameWith({ ann: hallwayEntrance, bob: hallwayEntrance })
  const inside = enter(start)

  it("shouts now and then for as long as somebody is there", () => {
    const back = world.rooms[ROOM].doors.find(({ to }) => to.room === bathroom)!
    const { marker, room } = back.to
    const inBathroom = world.rooms[room].markers[marker]
    for (const place of [interiorEntrance, inBathroom]) {
      let state = withPlayer(inside, "ann", { place })
      const shouts = [guestOf(state, ID).says!]
      for (let i = 0; i < 4 * CONFIG.shoutEvery; i += 1) {
        state = tick(world, state, {})
        const guest = guestOf(state, ID)
        expect(isUpset(guest)).toBe(true)
        if (guest.says !== shouts.at(-1)) shouts.push(guest.says!)
      }
      expect(shouts).toHaveLength(5)
      shouts.slice(1).forEach(({ line, since }, i) => {
        expect(since - shouts[i].since).toBe(CONFIG.shoutEvery)
        expect(line).not.toBe(shouts[i].line)
        expect(OUTBURSTS).not.toContain(line)
        expect(DIALOGUE[line].isShouted).toBe(true)
      })
    }
  })

  it("does so each time, never with the same words twice in a row", () => {
    let state = start
    const lines: LineId[] = []
    for (let i = 0; i < 6; i += 1) {
      state = enter(state)
      expect(burstsOut(state)).toBe(true)
      lines.push(guestOf(state, ID).says!.line)
      // Once before they are calm again, and once after
      state = run(leave(state), i % 2 === 0 ? 3 * SECOND : 2 * CALM)
    }
    lines.slice(1).forEach((line, i) => expect(line).not.toBe(lines[i]))
    expect(new Set(lines)).toEqual(new Set(OUTBURSTS))
  })

  it("costs them happiness once, as ever", () => {
    const { ready, disturbed } = CONFIG.stars
    const again = enter(run(leave(inside), 2 * CALM))
    for (const state of [inside, run(inside, 20 * SECOND), again])
      expect(happinessOf(guestOf(state, ID))).toBe(ready + disturbed)
  })

  it("shouts once at two who come in together", () => {
    const both = enter(start, "ann", "bob")
    expect(burstsOut(both)).toBe(true)
    // Bob right behind Ann
    const { says } = guestOf(inside, ID)
    const behind = enter(run(inside, 5), "bob")
    expect(guestOf(behind, ID).says).toEqual(says)
  })

  it("shouts again at a second who comes in later", () => {
    const { says } = guestOf(inside, ID)
    const later = statesUntil(inside, ({ step }) =>
      isSaidBy(says!, step, CONFIG),
    ).at(-1)!
    const second = enter(later, "bob")
    expect(burstsOut(second)).toBe(true)
    expect(guestOf(second, ID).says!.line).not.toBe(says!.line)
    // They are angry until both have gone.
    expect(isUpset(guestOf(run(leave(second), 2 * CALM), ID))).toBe(true)
    const empty = leave(second, "ann", "bob")
    expect(isUpset(guestOf(run(empty, CALM), ID))).toBe(false)
  })

  it("isn't bothered by who walks into another room", () => {
    const { hallwayEntrance: ann } = world.guestRooms["room-1"]
    const elsewhere = gameWith({ ann, bob: hallwayEntrance })
    const open = Object.fromEntries(
      Object.keys(elsewhere.doors).map((id) => [id, true]),
    )
    const walking = { ann: { ...NO_INPUT, moveY: IN } }
    const other = run({ ...elsewhere, doors: open }, 2 * SECOND, walking)
    expect(isIn(other, "ann", "room-1")).toBe(true)
    expect(guestOf(other, ID).says).toBeUndefined()
    expect(burstsOut(enter(other, "bob"))).toBe(true)
  })

  it("isn't said anything kind to, until they are calm", () => {
    const tapIn = (state: GameState) => {
      const beside = withPlayer(state, "ann", { place: BED.beside })
      return interactionsOf(world, beside, beside.players[0], CONFIG).tap
    }
    expect(tapIn(inside)).toBeNull()
    expect(tapIn(run(leave(inside), CALM))?.kind).toBe("greet")
  })

  it("has two of a room each shout, with words of their own", () => {
    const [guest] = start.guests
    const other = { ...guest, ...AT_DESK, id: "sam" }
    const state = enter({ ...start, guests: [guest, other] })
    const lines = state.guests.map(({ says }) => says?.line)
    for (const line of lines) expect(OUTBURSTS).toContain(line)
    expect(new Set(lines).size).toBe(2)
    // The desk is still taken, whatever the other is about to do.
    const due = { ...state, guests: [{ ...state.guests[0] }, state.guests[1]] }
    const calm = run(leave(due), CALM)
    expect(calm.guests.map(({ doing }) => doing)).toEqual([
      ...["reading", "working"],
    ])
  })
})

describe("who isn't angry as a player comes in", () => {
  const places = { ann: hallwayEntrance, bob: FAR }
  const isQuietAs = (state: GameState) => {
    let now = state
    for (let i = 0; i < 2 * SECOND; i += 1) {
      now = tick(world, now, { ann: { ...NO_INPUT, moveY: IN } })
      if (burstsOut(now)) return false
    }
    expect(isIn(now, "ann")).toBe(true)
    return true
  }

  it("is no reader or worker, to begin with", () => {
    expect(isQuietAs(gameWith(places))).toBe(false)
    expect(isQuietAs(gameWith(places, AT_DESK))).toBe(false)
  })

  it("is one who sleeps", () => {
    const asleep = { ...IN_BED, ...asleepSince(12 * HOUR) }
    expect(isQuietAs(gameWith(places, asleep))).toBe(true)
  })

  it("is one who sits up as they were woken, who has words of their own", () => {
    const { doing: _, ...abed } = asleepSince(12 * HOUR)
    void _
    const says = { line: "getOut", since: 1 } as const
    const woken = { ...IN_BED, ...abed, doing: { upset: 0 }, woken: 1, says }
    expect(isQuietAs(gameWith(places, woken))).toBe(true)
  })

  it.each<[string, Partial<Guest>]>([
    ["looks at their room", { plan: "inspect" }],
    ["is back from an outing", { plan: "comeBack" }],
    ["goes out", { plan: "goOut" }],
    ["goes down to check out", { plan: "bringKey" }],
  ])("is one who %s", (_, change) => {
    const { doing: __, ...guest } = {
      ...guestOf(gameWith(places), ID),
      ...change,
    }
    void __
    const state = { ...gameWith(places), guests: [guest] }
    // With the bed unmade, they look at it for a while.
    const fixtures = { ...state.fixtures, "bed-3": { done: false, work: 0 } }
    expect(isQuietAs({ ...state, fixtures })).toBe(true)
  })

  it.each<[string, Partial<Guest>]>([
    ["out", { decided: 0, outing: { at: 12 * HOUR, lasts: 3 * HOUR } }],
    ["down to check out", { checksOut: 1, checkOutAt: 12 * HOUR }],
  ])("is one who gets up to go %s", (_, change) => {
    // So near that they are still at it as somebody comes in
    const near = run(gameWith(places), 6, { ann: { ...NO_INPUT, moveY: IN } })
    const state = enter(withGuest(near, ID, change))
    expect(guestOf(state, ID).doing).toMatchObject({ from: "bed" })
    expect(isUpset(guestOf(state, ID))).toBe(false)
    expect(isQuietAs(state)).toBe(true)
  })

  it("is one with a mouse in their room, and one who was just helped with it", () => {
    const mouse = { place: guestDestination, random: 1, sits: 1 }
    const mousy = {
      ...gameWith(places, { doing: "panics", mouseSteps: 1 }),
      mice: { [ROOM]: mouse },
    }
    expect(isQuietAs(mousy)).toBe(true)
    // Someone else in that room neither
    const [guest] = mousy.guests
    const other = { ...guest, ...IN_BED, id: "sam" }
    const inside = enter({ ...mousy, guests: [guest, other] })
    expect(inside.guests.some(isUpset)).toBe(false)

    const chased = { ...inside, mice: { [ROOM]: "gone" as const } }
    const back = leave(
      statesUntil(chased, ({ guests }) =>
        guests.every(({ doing }) => doing === "reading"),
      ).at(-1)!,
    )
    const again = enter(back)
    expect(again.guests.some(isUpset)).toBe(false)
    // So it costs them nothing either.
    expect(again.guests.map(({ disturbed }) => disturbed)).toEqual([
      ...[undefined, undefined],
    ])
    expect(stateOf(again, world)).toBe(again)
    // But that doesn't last for good.
    const later = run(
      leave(again),
      stepsIn(CONFIG.panic.thankfulMinutes, CONFIG),
    )
    const { guests } = enter(later)
    expect(guests.every(isUpset)).toBe(true)
    expect(guests.every(({ disturbed }) => disturbed)).toBe(true)
  })

  it("is one with a player there as they came in themselves", () => {
    const back = { ...guestOf(gameWith({}), ID), plan: "comeBack" } as const
    const { doing: _, busyUntil: __, ...comes } = back
    void [_, __]
    const state = {
      ...gameWith({ ann: interiorEntrance, bob: FAR }),
      guests: [{ ...comes, place: hallwayEntrance }],
    }
    const states = statesUntil(
      state,
      (now) => guestOf(now, ID).doing === "reading",
    )
    expect(states.some((now) => isUpset(guestOf(now, ID)))).toBe(false)
  })

  it("is one with somebody who has only been in their bathroom", () => {
    const { to } = world.rooms[bathroom!].doors.find(
      (each) => each.to.room === ROOM,
    )!
    const door = world.rooms[bathroom!].doors[0]
    const beyond = world.rooms[ROOM].doors.find(
      (each) => each.to.room === bathroom,
    )!.to
    const place = world.rooms[bathroom!].markers[beyond.marker]
    const start = gameWith({ ann: place, bob: FAR })
    const doors = { ...start.doors, [door.id]: true }
    const { x } = world.rooms[ROOM].markers[to.marker]
    const moveX = Math.sign(x - place.x) as -1 | 1
    const state = run({ ...start, doors }, SECOND, {
      ann: { ...NO_INPUT, moveX },
    })
    expect(isIn(state, "ann")).toBe(true)
    expect(guestOf(state, ID).says).toBeUndefined()
  })
})

describe("a guest who has just settled in", () => {
  const PRESS = { ...NO_INPUT, interactPressed: true, interactHeld: true }
  // Ann was there as they came in.
  const start = gameWith(
    { ann: guestDestination, bob: hallwayEntrance },
    { place: guestDestination },
  )
  const annOf = ({ players }: GameState) =>
    players.find(({ id }) => id === "ann")!

  it("minds nobody who comes in while a player talks to them, nor after", () => {
    const talking = tick(world, start, { ann: PRESS })
    expect(annOf(talking).talk).toMatchObject({ guest: ID, line: "settledIn" })
    let state = enter(talking, "bob")
    expect(annOf(state).talk).toBeDefined()
    for (let i = 0; i < 20 * SECOND; i += 1) {
      expect(isUpset(guestOf(state, ID))).toBe(false)
      expect(guestOf(state, ID).says).toBeUndefined()
      expect(guestOf(state, ID).disturbed).toBeUndefined()
      state = tick(world, state, {})
    }
    expect(annOf(state).talk).toBeUndefined()
    // Another time, with nobody talking to them, they do.
    expect(burstsOut(enter(leave(state, "bob"), "bob"))).toBe(true)
  })

  it("can't be talked to while they are angry", () => {
    const angry = enter(start, "bob")
    expect(burstsOut(angry)).toBe(true)
    const beside = withPlayer(angry, "ann", { place: guestOf(angry, ID).place })
    const pressed = tick(world, beside, { ann: PRESS })
    expect(annOf(pressed).talk).toBeUndefined()
    // Their shout goes on from when it began.
    expect(guestOf(run(pressed, 10), ID).says).toEqual(guestOf(angry, ID).says)
  })
})

describe("a guest who wants a towel", () => {
  const places = { ann: hallwayEntrance, bob: hallwayEntrance }
  const wants = { what: "towel", since: 1 } as const
  const wanting = (change: Partial<Guest> = IN_BED) => {
    const state = gameWith(places, { ...change, wants, calledAt: 0 })
    const since = state.step - 1
    return {
      ...withGuest(state, ID, { wants: { what: "towel", since } }),
      towels: towelsOf("ann"),
    }
  }
  const PRESS: PlayerInput = {
    ...NO_INPUT,
    interactPressed: true,
    interactHeld: true,
  }
  const given = (state: GameState) =>
    tick(world, withPlayer(state, "ann", { place: BED.beside }), {
      ann: PRESS,
    })

  it("isn't angry at who brings it, and thanks them", () => {
    const inside = enter(wanting())
    expect(guestOf(inside, ID).says).toBeUndefined()
    const thanked = given(inside)
    expect(guestOf(thanked, ID).says?.line).toBe("getsTowel")
    expect(
      guestOf(run(thanked, 2 * CONFIG.shoutEvery), ID).says,
    ).toBeUndefined()
  })

  it("isn't at who comes to see them without it either", () => {
    const inside = enter(wanting(), "bob")
    expect(isUpset(guestOf(inside, ID))).toBe(false)
    expect(guestOf(inside, ID).says).toBeUndefined()
    expect(guestOf(inside, ID).disturbed).toBeUndefined()
  })

  it("has who shares their room mind nobody who comes for it", () => {
    const state = wanting()
    const { wants: _, calledAt: __, ...guest } = guestOf(state, ID)
    void [_, __]
    const other = { ...guest, ...AT_DESK, id: "sam" }
    const inside = enter({ ...state, guests: [...state.guests, other] })
    expect(inside.guests.some(isUpset)).toBe(false)
    expect(inside.guests.map(({ says }) => says)).toEqual([
      ...[undefined, undefined],
    ])
    expect(inside.guests.some(({ disturbed }) => disturbed)).toBe(false)
  })

  it("is again at who comes in long after they got it", () => {
    const thanked = given(enter(wanting()))
    const outside = withPlayer(thanked, "ann", { place: FAR })
    const later = run(outside, 2 * stepsIn(CONFIG.gratefulMinutes, CONFIG))
    expect(burstsOut(enter(later, "bob"))).toBe(true)
  })

  it("thanks who brings it, if they were angry before they called", () => {
    const { guests } = enter(gameWith(places), "bob")
    const [{ doing, says }] = guests
    const angry = withGuest(wanting(), ID, { doing, says })
    const thanked = given(enter(angry, "ann"))
    expect(guestOf(thanked, ID)).toMatchObject({
      ...{ doing: "reading", says: { line: "getsTowel" } },
    })
    expect(guestOf(thanked, ID).wants).toBeUndefined()
  })
})

describe("what comes due while a guest is angry", () => {
  /** Ann stays in there all the while. */
  const angry = (change: Partial<Guest>, minutes = 12 * HOUR) => {
    const outside = gameWith(
      { ann: hallwayEntrance, bob: FAR },
      change,
      minutes,
    )
    const inside = enter(outside)
    expect(isUpset(guestOf(inside, ID))).toBe(true)
    return inside
  }

  it.each([
    ["in bed", IN_BED],
    ["at their desk", AT_DESK],
    ["on their feet", { doing: "toDesk", place: MIDWAY } as const],
  ])("has them go out or check out all the same: %s", (_, change) => {
    const soon = 12 * HOUR + 5
    const outing = { at: soon, lasts: 3 * HOUR }
    const goes = statesUntil(
      angry({ ...change, decided: 0, outing }),
      (state) => guestOf(state, ID).plan === "out",
    )
    expect(minutesOf(goes.at(-1)!)).toBeLessThan(soon + HOUR)
    const leaves = statesUntil(
      angry({ ...change, checksOut: 1, checkOutAt: soon }),
      (state) => guestOf(state, ID).plan === "checkOut",
    )
    expect(minutesOf(leaves.at(-1)!)).toBeLessThan(soon + HOUR)
    for (const state of [...goes, ...leaves].filter((_, i) => i % 20 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it.each([
    ["in bed", IN_BED],
    ["at their desk", AT_DESK],
  ])("has them sleep at night once they are alone: %s", (_, change) => {
    const { tired } = awakeSince(12 * HOUR)
    const { trait } = guestOf(gameWith({}), ID)
    const bed = bedtimeOf({ trait, tired }, CONFIG)
    const late = {
      ...angry({ ...change, tired }, bed - 10),
    }
    const kept = run(late, stepsIn(HOUR, CONFIG))
    expect(isUpset(guestOf(kept, ID))).toBe(true)
    const states = statesUntil(leave(kept), (state) =>
      isAsleep(guestOf(state, ID)),
    )
    expect(states.length).toBeLessThan(CALM + 10 * SECOND)
    expect(guestOf(states.at(-1)!, ID).woken).toBeUndefined()
  })

  it("has a mouse come, which they get up for at once", () => {
    const byDoor = world.guestRooms[ROOM].hallwayEntrance
    const unmade = { done: false, work: 0 }
    for (const change of [IN_BED, AT_DESK]) {
      const inside = angry(change)
      const state = {
        ...withPlayer(inside, "bob", { place: byDoor }),
        mice: { [ROOM]: "notYet" as const },
        fixtures: { ...inside.fixtures, "bed-5": unmade },
      }
      const states = statesUntil(
        state,
        ({ mice }) => typeof mice[ROOM] === "object",
      )
      expect(guestOf(states.at(-1)!, ID).says?.line).toBe("mouse")
    }
  })

  it.each(["bed", "desk"] as const)(
    "has them go on getting up from their %s, and not begin again",
    (from) => {
      const { place } = from === "bed" ? IN_BED : AT_DESK
      const rises = CONFIG.riseSteps - 5
      const then = from === "bed" ? "toDesk" : "toBed"
      const start = gameWith({ ann: interiorEntrance, bob: FAR }, { place })
      const kept = withGuest(start, ID, {
        doing: { upset: 0, then: { rises, from, then } },
      })
      const { before } = world.guestRooms[ROOM].mouse!
      const byDoor = world.guestRooms[before].hallwayEntrance
      const unmade = { done: false, work: 0 }
      const due: GameState[] = [
        withGuest(kept, ID, {
          decided: 0,
          outing: { at: 12 * HOUR, lasts: 3 * HOUR },
        }),
        withGuest(kept, ID, { checksOut: 1, checkOutAt: 12 * HOUR }),
        {
          ...withPlayer(kept, "bob", { place: byDoor }),
          mice: { [ROOM]: "notYet" },
          fixtures: { ...kept.fixtures, "bed-5": unmade },
        },
      ]
      for (const state of due) {
        const { doing, says } = guestOf(tick(world, state, {}), ID)
        expect(says).toBeUndefined()
        expect(doing).toMatchObject({ from })
        expect((doing as { rises: number }).rises).toBeGreaterThanOrEqual(rises)
      }
    },
  )

  it("has them ring the desk later, and rings off if they did already", () => {
    const calls = [{ at: 12 * HOUR }]
    const kept = angry(IN_BED)
    const waiting = { ...kept, phone: { ...kept.phone, calls } }
    const busy = run(waiting, 5 * SECOND)
    expect(busy.phone.rings).toBeUndefined()
    const calm = statesUntil(
      leave(busy),
      ({ phone }) => phone.rings !== undefined,
    ).at(-1)!
    expect(calm.phone.rings?.by).toBe(ID)

    const ringing = {
      ...gameWith({ ann: hallwayEntrance, bob: FAR }),
      phone: {
        ...{ ...game.phone, day: 0, calls: [{ at: 12 * HOUR, by: ID }] },
        rings: { by: ID, since: gameWith({}).step },
      },
    }
    const cut = enter(ringing)
    expect(burstsOut(cut)).toBe(true)
    expect(cut.phone.rings).toBeUndefined()
    const line: LineId = "asksForTowel"
    const talk = { guest: ID, line, since: ringing.step }
    const { rings: _, ...taken } = ringing.phone
    void _
    const { x, y } = world.phone!
    const bob = { place: { x, y: y - CONFIG.playerHalfSize - 1 }, talk }
    const hungUp = enter(withPlayer({ ...ringing, phone: taken }, "bob", bob))
    expect(burstsOut(hungUp)).toBe(true)
    expect(hungUp.players.find(({ id }) => id === "bob")!.talk).toBeUndefined()
    // They haven't said what they want, so they call again.
    const again = statesUntil(
      leave(hungUp),
      ({ phone }) => phone.rings !== undefined,
      stepsIn(3 * HOUR, CONFIG),
    )
    expect(again.at(-1)!.phone.rings?.by).toBe(ID)
  })
})
