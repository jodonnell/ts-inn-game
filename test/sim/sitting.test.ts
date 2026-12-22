import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isOffFeet, isRising, isUpset } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isToMakeUp } from "@/src/sim/makingUp"
import { MINDS } from "@/src/sim/minding"
import { isRemark } from "@/src/sim/passingBy"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"
import { at, DAY, HOUR, minutesOf, until } from "./saturday"
import { awakeSince, outOfBed } from "./tired"
import { EAGER, guestIn, morning, NEVER, ROOM, untilSo } from "./downstairs"

/*
 * Guests who come down to sit in the lobby for a while: see sitting.ts.
 */

const LOBBY = roomAt(world, world.desk)
const { lasts, backBefore } = CONFIG.lobby
const plansOf = (states: readonly GameState[], room = ROOM) =>
  states
    .map((state) => guestIn(state, room).plan)
    .filter((plan, i, all) => plan !== all[i - 1])
const isSitting = (state: GameState) => guestIn(state).plan === "sit"
/** Back in their room, after having been down. */
const isBack = (state: GameState, was: GameState) =>
  guestIn(was).plan === "goUp" && guestIn(state).plan === "stay"
/** From before they go down until they are back in their room. */
const tripFrom = (start: GameState, config = EAGER, inn: World = world) => {
  const down = untilSo(
    start,
    (state) => guestIn(state).plan === "goUp",
    config,
    ...([6 * HOUR, inn] as const),
  )
  const up = untilSo(
    down.at(-1)!,
    (state) => guestIn(state).plan === "stay",
    config,
    ...([6 * HOUR, inn] as const),
  )
  return [...down, ...up.slice(1)]
}

describe("a guest who comes down for a while", () => {
  const start = morning()
  const trip = tripFrom(start)

  it("walks to a seat of the lobby, sits there for a while, and goes back up", () => {
    expect(plansOf(trip)).toEqual(["stay", "goSit", "sit", "goUp", "stay"])
    const sat = trip.filter(isSitting)
    for (const state of sat) {
      const { place, seat, doing } = guestIn(state)
      expect(world.seats.find(({ id }) => id === seat)?.down).toEqual(place)
      expect(doing).toBe("sitting")
      expect(isOffFeet(guestIn(state))).toBe(true)
    }
    const minutes = minutesOf(sat.at(-1)!) - minutesOf(sat[0])
    expect(minutes).toBeGreaterThanOrEqual(lasts.from - 1)
    expect(minutes).toBeLessThanOrEqual(lasts.to + 1)
    const last = guestIn(trip.at(-1)!)
    expect(roomAt(world, last.place)).toBe(ROOM)
    expect(last.seat).toBeUndefined()
  })

  it("gets up from the bed and from the seat, and goes on foot, through nothing", () => {
    trip.slice(1).forEach((state, i) => {
      const [was, is] = [guestIn(trip[i]), guestIn(state)]
      if (isOffFeet(is)) return
      expect(isStuckIn(world, state.doors, is.place, CONFIG)).toBe(false)
      if (isOffFeet(was)) return
      const far = Math.hypot(is.place.x - was.place.x, is.place.y - was.place.y)
      expect(far).toBeLessThanOrEqual(CONFIG.guestSpeed + 1)
    })
    const rising = trip.filter((state) => {
      const { doing } = guestIn(state)
      return typeof doing === "object" && "rises" in doing
    })
    expect(rising).toHaveLength(2 * (CONFIG.riseSteps - 1))
  })

  it("shuts the doors behind them, and leaves nothing to be made up", () => {
    const { fixtures, litter } = start
    const passed = new Set(
      trip.flatMap(({ doors }) =>
        Object.keys(doors).filter((door) => doors[door]),
      ),
    )
    expect(passed.size).toBe(2)
    for (const state of trip) {
      expect(state.fixtures).toEqual(fixtures)
      expect(state.litter).toEqual(litter)
      expect(isToMakeUp(world, state, ROOM)).toBe(false)
    }
    const { doors } = trip.find(isSitting)!
    expect(Object.values(doors)).not.toContain(true)
    expect(Object.values(trip.at(-1)!.doors)).not.toContain(true)
    // And finds nothing changed in it.
    const [before, after] = [start, trip.at(-1)!].map((state) =>
      happinessOf(guestIn(state)),
    )
    expect(after).toBe(before)
    expect(guestIn(trip.at(-1)!).madeUp).toBeUndefined()
  })

  it("does so out of an unmade bed's room too, without a word about it", () => {
    const unmade = {
      ...start,
      fixtures: {
        ...start.fixtures,
        "bed-4": { done: false, work: 0 },
      },
    }
    for (const state of tripFrom(unmade)) {
      expect(isToMakeUp(world, state, ROOM)).toBe(false)
      expect(guestIn(state).notMadeUp).toBeUndefined()
    }
  })

  it("goes on with their day in their room", () => {
    const later = untilSo(
      trip.at(-1)!,
      (state) => guestIn(state).doing === "working",
      NEVER,
    )
    expect(plansOf(later)).toEqual(["stay"])
  })

  it("can be saved at any moment, and be sent to a friend", () => {
    for (const plan of ["stay", "goSit", "sit", "goUp"] as const) {
      const all = trip.filter(
        (state) => guestIn(state).plan === plan && guestIn(state).seat,
      )
      // They still have it as they get up from it.
      expect(all.length).toBeGreaterThan(0)
      for (const state of [all[0], all[all.length >> 1], all.at(-1)!]) {
        expect(stateOf(JSON.parse(JSON.stringify(state)), world)).not.toBeNull()
        const read = readSave(writeSave(state))
        expect(read).toEqual({ ok: true, state })
        const [next, other] = [state, read.ok ? read.state : state].map(
          (each) => tick(world, each, {}, EAGER),
        )
        expect(other).toEqual(next)
      }
    }
  })
})

it.each(world.seats.map((seat) => [seat.id, seat] as const))(
  "can be in %s, from the furthest room and back",
  (_, seat) => {
    const only: World = { ...world, seats: [seat] }
    const start = morning({ minutes: 9 * HOUR })
    const trip = tripFrom(start, EAGER, only)
    expect(guestIn(trip.find(isSitting)!).place).toEqual(seat.down)
    expect(isBack(trip.at(-1)!, trip.at(-2)!)).toBe(true)
  },
)

describe("several who come down", () => {
  const ROOMS = ["room-1", "room-2", "room-3", "room-4"]
  const seatsTaken = ({ guests }: GameState) =>
    guests.flatMap(({ seat }) => seat ?? [])

  it("each take a seat of their own, as they set off", () => {
    for (const seed of [1, 2, 3, 4]) {
      const start = morning({ rooms: ROOMS, seed })
      const states = untilSo(start, ({ guests }) =>
        guests.every(({ plan }) => plan === "sit"),
      )
      expect(seatsTaken(states[1])).toHaveLength(ROOMS.length)
      for (const state of states) {
        const taken = seatsTaken(state)
        expect(new Set(taken).size).toBe(taken.length)
      }
      const places = states
        .at(-1)!
        .guests.map(({ place }) => `${place.x} ${place.y}`)
      expect(new Set(places).size).toBe(ROOMS.length)
    }
  })

  it("stay in their rooms while no seat is free", () => {
    const few: World = { ...world, seats: world.seats.slice(0, 2) }
    const start = morning({ rooms: ROOMS })
    const states = untilSo(
      start,
      ({ guests }) => guests.some(({ plan }) => plan === "goUp"),
      EAGER,
      ...([6 * HOUR, few] as const),
    )
    for (const state of states.slice(1))
      expect(seatsTaken(state).length).toBeLessThanOrEqual(2)
    const down = states.filter(
      ({ guests }) => guests.filter(({ plan }) => plan === "sit").length === 2,
    )
    expect(down.length).toBeGreaterThan(0)
  })
})

describe("a guest stays in their room", () => {
  /** What they do in the hours after they have read for long enough. */
  const expectToStay = (start: GameState, minutes = 2 * HOUR) => {
    const states = untilSo(
      start,
      (state) => minutesOf(state) >= minutesOf(start) + minutes,
    )
    for (const state of states) {
      expect(["goSit", "sit"]).not.toContain(guestIn(state).plan)
      expect(guestIn(state).seat).toBeUndefined()
    }
    return states
  }

  it("on the day they check out", () => {
    expectToStay(morning({ change: { checksOut: 0, checkOutAt: 13 * HOUR } }))
  })
  it("with a hangover, until it is over", () => {
    const until = CONFIG.hangover.until
    const start = morning({
      minutes: until - HOUR,
      change: { purpose: "party", hungover: true },
    })
    expectToStay(start, HOUR - 1)
  })
  it("with a towel to come", () => {
    const wants = { what: "towel", since: 0 } as const
    const start = morning({ change: { calledOn: 0 } })
    const guests = start.guests.map((guest) => ({
      ...guest,
      wants: { ...wants, since: start.step },
    }))
    expectToStay({ ...start, guests })
  })
  it("once it is evening for them", () => {
    const { evening } = CONFIG.traits.ordinary
    const soon = evening - lasts.from - backBefore
    expectToStay(morning({ minutes: soon }), HOUR)
  })
  it("shortly before they go out, and then goes on time", () => {
    const outing = { at: 11 * HOUR + 30, lasts: 2 * HOUR }
    const states = expectToStay(morning({ change: { outing } }), 100)
    const gone = states.find((state) => guestIn(state).plan === "goOut")!
    expect(minutesOf(gone) - outing.at).toBeLessThan(5)
  })
  it.each([
    ["is to leak", "notYet"],
    ["leaks", { work: 0 }],
  ] as const)("while it %s", (_, leak) => {
    const room = "room-3"
    const game = morning({ rooms: [room] })
    const states = untilSo(
      { ...game, leaks: { ...game.leaks, [room]: leak } },
      (state) => minutesOf(state) >= 12 * HOUR,
    )
    expect(plansOf(states, room)).toEqual(["stay"])
  })
  it("while they are on the phone, or call the desk", () => {
    const game = morning()
    const { id } = guestIn(game)
    const call = { at: 10 * HOUR, by: id }
    const phone = {
      ...{ ...game.phone, day: 0, calls: [call] },
      rings: { by: id, since: game.step },
    }
    expect(guestIn(tick(world, { ...game, phone }, {}, EAGER)).seat).toBe(
      undefined,
    )
    const talk = { guest: id, line: "asksForTowel", since: game.step } as const
    const [ann, bob] = game.players
    const byPhone = middleOf(world.counter!.behind)
    const onPhone: GameState = {
      ...{ ...game, players: [{ ...ann, talk, place: byPhone }, bob] },
      phone: { ...game.phone, day: 0, calls: [call] },
    }
    expect(guestIn(tick(world, onPhone, {}, EAGER)).seat).toBeUndefined()
    // They could go otherwise.
    expect(guestIn(tick(world, game, {}, EAGER)).seat).toBeDefined()
  })
})

it("gets back in time for an outing, however long they would have stayed", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const outing = { at: 12 * HOUR + 10, lasts: 2 * HOUR }
    const start = morning({ seed, change: { outing } })
    const states = untilSo(start, (state) => guestIn(state).plan === "goOut")
    expect(plansOf(states)).toEqual([
      ...["stay", "goSit", "sit", "goUp", "stay", "goOut"],
    ])
    const back = states.findIndex(
      (state, i) => i > 0 && isBack(state, states[i - 1]),
    )
    expect(minutesOf(states[back])).toBeLessThanOrEqual(outing.at)
    expect(minutesOf(states.at(-1)!) - outing.at).toBeLessThan(5)
  }
})

it("doesn't call from their room while they are down", () => {
  const start = morning()
  const seated = untilSo(start, isSitting).at(-1)!
  const now = Math.floor(minutesOf(seated))
  const calling: GameState = {
    ...seated,
    phone: { ...seated.phone, day: 0, calls: [{ at: now }] },
  }
  const states = untilSo(
    calling,
    ({ phone }) => phone.rings !== undefined,
    NEVER,
  )
  const [before, last] = states.slice(-2)
  expect(guestIn(last).plan).toBe("stay")
  expect(plansOf(states)).toEqual(["sit", "goUp", "stay"])
  expect(before.phone.calls).toHaveLength(1)
})

describe("with players about", () => {
  const { seats, guestRooms } = world
  const seated = untilSo(morning(), isSitting).at(-1)!
  const seat = seats.find(({ id }) => id === guestIn(seated).seat)!
  const press = { ...NO_INPUT, interactPressed: true }
  const with_ = (state: GameState, places: Record<string, Place>) => ({
    ...state,
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
  })

  const { hallwayEntrance, interiorEntrance } = guestRooms[ROOM]
  const door = world.rooms[ROOM].doors.find(({ to }) => to.room === "hallway")!
  const inwards = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
  const withAnnAt = (state: GameState, place: Place): GameState => ({
    ...state,
    players: state.players.map((player) =>
      player.id === "ann" ? { ...player, place } : player,
    ),
  })
  const annIsIn = ({ players }: GameState) =>
    roomAt(world, players.find(({ id }) => id === "ann")!.place) === ROOM
  /** The game with ann outside the open door of the room. */
  const outside = (state: GameState): GameState => ({
    ...with_(state, { ann: hallwayEntrance, bob: world.desk }),
    doors: { ...state.doors, [door.id]: true },
  })
  /** Every state as ann goes through the door, in or out, until she has. */
  const annWalks = (start: GameState, moveY: -1 | 1) => {
    const isThere = (state: GameState) => annIsIn(state) === (moveY === inwards)
    const states = [start]
    while (!isThere(states.at(-1)!)) {
      expect(states.length).toBeLessThan(5 * CONFIG.stepsPerSecond)
      const inputs = { ann: { ...NO_INPUT, moveY } }
      states.push(tick(world, states.at(-1)!, inputs, EAGER))
    }
    return states
  }
  /** The first state with ann in the room, just as this is so without her. */
  const annComesInAs = (
    isSo: (guest: Guest) => boolean,
    change: Partial<Guest> = {},
  ) => {
    // She needs some time to get there.
    const busyUntil = 10 * HOUR + 10
    const start = morning({ change: { busyUntil, ...change } })
    const states = untilSo(outside(start), (state) => isSo(guestIn(state)))
    const takes = annWalks(states[0], inwards).length - 1
    return annWalks(states.at(-1 - takes)!, inwards).at(-1)!
  }
  const isStandingUp = ({ doing, seat }: Guest) =>
    seat !== undefined && isRising(doing) && doing.rises > 0
  const hasStood = ({ doing, seat }: Guest) =>
    seat !== undefined && doing === "toBed"
  const expectUpsetWithSeat = (state: GameState) => {
    expect(annIsIn(state)).toBe(true)
    expect(isUpset(guestIn(state).doing)).toBe(true)
    expect(guestIn(state).seat).toBeDefined()
  }

  it("nobody is disturbed by who walks into the empty room", () => {
    const inside = annWalks(outside(seated), inwards).at(-1)!
    expect(annIsIn(inside)).toBe(true)
    const states = untilSo(
      inside,
      (state) => minutesOf(state) > minutesOf(inside) + 10,
    )
    for (const state of states) {
      const { disturbed, says, plan } = guestIn(state)
      expect([disturbed, says, plan]).toEqual([undefined, undefined, "sit"])
    }
  })

  it("either says something kind to who sits there, who sits on", () => {
    for (const id of ["ann", "bob"]) {
      const far = guestRooms["room-1"].guestDestination
      const other = id === "ann" ? "bob" : "ann"
      const state = with_(seated, { [id]: seat.beside, [other]: far })
      const me = state.players.find((player) => player.id === id)!
      expect(interactionsOf(world, state, me, CONFIG).tap).toEqual({
        ...{ kind: "greet", guest: guestIn(state).id },
      })
      const after = tick(world, state, { [id]: press }, EAGER)
      expect(after.players.find((p) => p.id === id)!.said).toBeDefined()
      expect(guestIn(after)).toEqual(guestIn(tick(world, state, {}, EAGER)))
    }
  })

  it("has nothing to talk about on the way", () => {
    const states = tripFrom(morning())
    for (const plan of ["goSit", "goUp"] as const) {
      const onTheWay = states.filter(
        (state) => guestIn(state).plan === plan && !isOffFeet(guestIn(state)),
      )
      const there = onTheWay[onTheWay.length >> 1]
      const state = with_(there, { ann: guestIn(there).place })
      const { tap } = interactionsOf(world, state, state.players[0], CONFIG)
      expect(tap?.kind).not.toBe("talk")
    }
  })

  it("says something in passing at most once on each way, and nothing while sitting", () => {
    // Bob stands in the hallway, and Ann by the seats.
    const { "lobby-door": inHall } = world.rooms.hallway.markers
    const places = { ann: seat.beside, bob: inHall }
    const states = tripFrom(with_(morning(), places))
    const remarks = states.flatMap((state, i) => {
      const { says, plan } = guestIn(state)
      const before = i > 0 ? guestIn(states[i - 1]).says : undefined
      return says && isRemark(says.line) && says.since !== before?.since
        ? [plan]
        : []
    })
    expect(remarks).toEqual(["goSit", "goUp"])
  })

  it("minds what lies near the seat, once", () => {
    const [id] = Object.keys(seated.litter)
    const { beside } = seat
    const messy: GameState = {
      ...with_(seated, { ann: guestRooms["room-1"].guestDestination }),
      litter: {
        ...seated.litter,
        [id]: { kind: "floor", x: beside.x, y: beside.y },
      },
    }
    const states = untilSo(messy, (state) => guestIn(state).plan === "goUp")
    const said = states.filter((state, i) => {
      const says = guestIn(state).says
      return (
        MINDS.some((line) => line === says?.line) &&
        says!.since !== guestIn(states[Math.max(0, i - 1)]).says?.since
      )
    })
    expect(said).toHaveLength(1)
    const [before, after] = [messy, states.at(-1)!].map((state) =>
      happinessOf(guestIn(state)),
    )
    expect(after - before).toBe(CONFIG.stars.sawLitter)
  })

  it.each([
    ["get up", isStandingUp],
    ["have just stood up", hasStood],
  ])("comes down later if somebody walks in on them as they %s", (_, isSo) => {
    const walkedIn = annComesInAs(isSo)
    expectUpsetWithSeat(walkedIn)
    const { seat: theirs } = guestIn(walkedIn)
    const left = annWalks(walkedIn, -inwards as -1 | 1).at(-1)!
    const states = untilSo(left, isSitting)
    expect(plansOf(states)).toEqual(["stay", "goSit", "sit"])
    expect(guestIn(states.at(-1)!).seat).toBe(theirs)
  })

  it.each([
    ["get up", isStandingUp],
    ["have just stood up", hasStood],
  ])(
    "has no seat any more as they go out past who walked in as they %s",
    (_, isSo) => {
      const outing = { at: 13 * HOUR, lasts: 2 * HOUR }
      const walkedIn = annComesInAs(isSo, { outing })
      expectUpsetWithSeat(walkedIn)
      // Out of the doorway, for them to shut the door behind them
      const clear = withAnnAt(walkedIn, interiorEntrance)
      const states = untilSo(clear, (state) => guestIn(state).plan === "out")
      expect(plansOf(states)).toEqual(["stay", "goOut", "out"])
      for (const state of states) {
        expect(stateOf(state, world)).toBe(state)
        const { plan, seat: theirs } = guestIn(state)
        if (plan !== "stay") expect(theirs).toBeUndefined()
      }
    },
  )

  it("nor as they go down to check out, if she stays all night", () => {
    const walkedIn = annComesInAs(hasStood, { checksOut: 1 })
    expectUpsetWithSeat(walkedIn)
    const morningAfter = at(walkedIn, DAY + 9 * HOUR)
    const due = {
      ...morningAfter,
      guests: morningAfter.guests.map((guest) => ({
        ...{ ...guest, decided: 1, checkOutAt: DAY + 9 * HOUR + 5 },
        ...awakeSince(DAY + 8 * HOUR),
      })),
    }
    const clear = withAnnAt(due, interiorEntrance)
    const states = untilSo(clear, (state) => guestIn(state).plan === "checkOut")
    for (const state of states) {
      expect(stateOf(state, world)).toBe(state)
      if (guestIn(state).plan !== "stay")
        expect(guestIn(state).seat).toBeUndefined()
    }
  })
})

it("happens about two or three times on a day in, between getting up and the evening", () => {
  let [trips, days] = [0, 0]
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const start = morning({
      ...{ rooms: ["room-1", "room-2", "room-4"], seed, minutes: 8 * HOUR },
    })
    const evening = CONFIG.traits.ordinary.evening
    const states = until(world, start, (state) => minutesOf(state) >= DAY)
    for (const { room } of start.guests) {
      days += 1
      const plans = states.map((state) => guestIn(state, room!).plan)
      trips += plans.filter(
        (plan, i) => plan === "goSit" && plans[i - 1] === "stay",
      ).length
    }
    for (const state of states)
      if (state.guests.some(({ plan }) => plan === "sit" || plan === "goSit"))
        expect(minutesOf(state)).toBeLessThan(evening)
  }
  expect(trips / days).toBeGreaterThanOrEqual(1.5)
  expect(trips / days).toBeLessThanOrEqual(3)
})

it("comes down only once the opening scene is over", () => {
  const ids = { seed: 1, players: ["ann", "bob"] }
  let state = createGame(world, { ...ids, scene: true })
  // As eager as can be, and long done with what they did
  const guests = state.guests.map((guest): Guest => {
    if (!guest.wasHere) return guest
    const { hungover: _, abed: __, ...up } = outOfBed(guest)
    void [_, __]
    const { startMinute } = CONFIG
    return {
      ...{ ...up, doing: "reading", busyUntil: 0, decided: 0, checksOut: 9 },
      ...{ trait: "ordinary", ...awakeSince(startMinute) },
    }
  })
  const leaks = { "room-3": "fixed" } as const
  state = { ...state, guests, leaks }
  while (state.playFrom === null) {
    for (const { seat, plan } of state.guests)
      expect([seat, plan === "goSit"]).toEqual([undefined, false])
    state = tick(world, state, {}, EAGER)
  }
  const later = untilSo(state, (each) =>
    each.guests.some(({ plan }) => plan === "goSit"),
  )
  expect(later.length).toBeGreaterThan(1)
})

it("sits out of the way of who waits at the desk", () => {
  for (const { down, beside } of world.seats)
    for (const place of [down, beside])
      expect(place.y).toBeGreaterThan(
        world.counter!.front.y + world.counter!.front.height,
      )
  expect(LOBBY).toBe(world.counter!.room)
})
