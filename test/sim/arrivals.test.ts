import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { drawTimes, stepArrivals } from "@/src/sim/arrivals"
import { bedOf, isAsleep } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { greet } from "@/src/sim/kindWords"
import { bedtimeOf } from "@/src/sim/meters"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { isDownstairs } from "@/src/sim/stays"
import { startTalk, toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { turnAtDesk } from "@/src/sim/ways"
import { findRoom, middleOf, roomAt, type Place } from "@/src/sim/world"
import { inRoom } from "../places"
import { quietInn as world } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR, minutesOf, until } from "./saturday"
import { roomToOffer } from "@/src/sim/freeRooms"
import { counterOf, isAtFrontDesk } from "@/src/sim/standing"
import { allDone } from "./allDone"

const { comes, apart } = CONFIG.arrivals
const STREET = roomAt(world, world.wayOut!)
const LOBBY = roomAt(world, world.desk)
const MINUTE_STEPS = CONFIG.stepsPerDay / DAY

/** Friday, just before anybody can come, with nobody in the inn, and all still to come. */
const beforeAll = (
  seed = 1,
  players: readonly string[] = ["ann"],
): GameState => ({
  ...at(createGame(world, { seed, players }), comes.from - 1),
  ...{ guests: [], mud: [] },
})
/** The same with only the first to come. */
const before = (seed = 1, players?: readonly string[]): GameState => {
  const all = beforeAll(seed, players)
  return {
    ...all,
    arrivals: { day: 0, came: 0, due: all.arrivals.due.slice(0, 1) },
  }
}
const newGuest = ({ guests }: GameState): Guest | undefined =>
  guests.find(({ cameLater }) => cameLater)
const planIs = (plan: Guest["plan"]) => (state: GameState) =>
  newGuest(state)?.plan === plan

describe("somebody new", () => {
  const seeds = Array.from({ length: 40 }, (_, seed) => seed)
  const comings = seeds.map((seed) =>
    until(world, before(seed), (state) => state.guests.length > 0),
  )

  it("comes in from the street on Friday afternoon", () => {
    const times = comings.map((states) => minutesOf(states.at(-1)!))
    for (const [game, states] of comings.entries()) {
      const { place } = states.at(-1)!.guests[0]
      expect(findRoom(world, place)).toBe(STREET)
      expect(times[game]).toBeGreaterThanOrEqual(comes.from)
      expect(times[game]).toBeLessThan(comes.to + 1 / MINUTE_STEPS)
    }
  })

  it("walks to the desk, and waits there", () => {
    const way = until(world, comings[1].at(-1)!, planIs("wait"))
    const rooms = way.map((state) => roomAt(world, newGuest(state)!.place))
    expect([...new Set(rooms)]).toEqual([STREET, LOBBY])
    expect(newGuest(way.at(-1)!)).toMatchObject({
      ...{ place: world.desk, room: null, waited: null },
    })
  })

  const guests = comings.map((states) => states.at(-1)!.guests[0])

  it("is somebody else in each game, as different as those who sleep there", () => {
    const all = (what: (guest: Guest) => unknown) => new Set(guests.map(what))
    const sizeOf = (kinds: object) => Object.keys(kinds).length
    expect(all((guest) => guest.personality).size).toBe(
      sizeOf(CONFIG.personalities),
    )
    expect(all((guest) => guest.trait).size).toBe(sizeOf(CONFIG.traits))
    expect(all((guest) => guest.purpose).size).toBe(sizeOf(CONFIG.purposes))
    expect(all((guest) => guest.worksHere)).toEqual(new Set([undefined, true]))
    expect(all((guest) => guest.craving === undefined).size).toBe(2)
    expect(all((guest) => guest.restless.rises).size).toBeGreaterThan(20)
    for (const { purpose, worksHere } of guests)
      if (worksHere) expect(purpose).toBe("work")
  })

  it("comes for a night to three, and has an alarm for the last morning", () => {
    const { from, to } = CONFIG.wakeToCheckOut
    for (const { cameOn, checksOut, alarm } of guests) {
      expect(cameOn).toBe(0)
      const rings = alarm! - checksOut * DAY
      expect(rings).toBeGreaterThanOrEqual(from)
      expect(rings).toBeLessThan(to)
    }
    const nights = guests.map(({ checksOut }) => checksOut)
    expect([...new Set(nights)].toSorted()).toEqual([1, 2, 3])
  })

  it("is as tired as one is in the afternoon, and goes to bed at night", () => {
    const { restedAt, byDay } = CONFIG.tiredness
    for (const guest of guests) {
      expect(guest.tired.level).toBeGreaterThan(restedAt)
      expect(guest.tired.level).toBeLessThan(byDay)
      const bedtime = bedtimeOf(guest, CONFIG)
      expect(bedtime).toBeGreaterThan(20 * HOUR)
      expect(bedtime).toBeLessThan(DAY + CONFIG.newDay)
    }
  })

  it("gets a cookie at the desk if the inn has some, and is like without in all else", () => {
    expect(guests.some(({ cookies }) => cookies)).toBe(false)
    const start = { ...before(1), innOwns: ["deskCookies"] as const }
    const came = until(world, start, ({ guests }) => guests.length > 0)
    const [guest] = came.at(-1)!.guests
    expect(guest).toEqual({ ...guests[1], cookies: true })
    expect(stateOf(came.at(-1)!, world)).toBe(came.at(-1))
  })

  it("is one that the game can have", () => {
    for (const states of comings) {
      const state = states.at(-1)!
      expect(stateOf(state, world)).toBe(state)
    }
  })
})

describe("those who come on the first day", () => {
  const games = Array.from({ length: 40 }, (_, seed) => beforeAll(seed))
  const dues = games.map(({ arrivals }) => arrivals.due)

  it("are three, one right behind the other", () => {
    for (const due of dues) {
      expect(due).toHaveLength(3)
      expect(due[0]).toBeGreaterThanOrEqual(comes.from)
      expect(due[2]).toBeLessThan(comes.to)
      for (const [i, time] of due.slice(1).entries())
        expect(time - due[i]).toBeGreaterThanOrEqual(apart)
    }
  })

  it("all stand at the desk at once, soaked, before the first has run out of patience", () => {
    for (const game of games.slice(0, 10)) {
      const isCrowd = ({ guests }: GameState) =>
        guests.filter(({ plan }) => plan === "wait").length === 3
      const { guests } = until(world, game, isCrowd).at(-1)!
      expect(guests.every(({ wet }) => wet)).toBe(true)
      expect(guests.some(({ waited }) => waited === null)).toBe(true)
    }
  })

  it("are unlike each other for as long as they are there", () => {
    for (const game of games) {
      const now = { day: 0, came: 0, due: [comes.from, comes.from, comes.from] }
      const { guests } = stepArrivals(
        world,
        { ...at(game, comes.from), arrivals: now },
        CONFIG,
      )
      for (const what of ["look", "personality", "purpose"] as const)
        expect(new Set(guests.map((guest) => guest[what])).size).toBe(3)
    }
  })
})

describe("those who come on later days", () => {
  const { later } = CONFIG.arrivals
  const ROOMS = Object.keys(world.guestRooms)
  /** That day as it begins, with these guests there, and those before it all come. */
  const morningOf = (
    day: number,
    { seed = 1, guests = [] }: { seed?: number; guests?: readonly Guest[] },
  ): GameState => ({
    ...at(createGame(world, { seed, players: ["ann"] }), day * DAY + 6 * HOUR),
    ...{ guests, mud: [], arrivals: { day: day - 1, came: 3, due: [] } },
  })
  const drawnFor = (state: GameState) =>
    stepArrivals(world, state, CONFIG).arrivals
  /** One in each of the first rooms, who stays until so many days later. */
  const lodgers = (day: number, leave: readonly number[]) => {
    const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
    return leave.map((left, i): Guest => ({
      ...{ ...guest, id: `in-${i}`, plan: "stay", room: ROOMS[i] },
      ...{ cameOn: day - 1, checksOut: day + left },
    }))
  }
  const seeds = Array.from({ length: 30 }, (_, seed) => seed)
  const DAYS = [1, 2, 9, 100]

  it("are enough for every room that is free by the evening, however late in the game", () => {
    for (const day of DAYS)
      for (const seed of seeds) {
        const all = drawnFor(morningOf(day, { seed }))
        expect(all.due.length).toBeGreaterThanOrEqual(ROOMS.length)
        const guests = lodgers(day, [0, 1, 2])
        const { due } = drawnFor(morningOf(day, { seed, guests }))
        // Who checks out that day leaves a free room too.
        expect(due.length).toBeGreaterThanOrEqual(ROOMS.length - 2)
        expect(due.length).toBeLessThan(ROOMS.length)
      }
  })

  it("come one at a time, all through the day", () => {
    for (const day of DAYS)
      for (const seed of seeds) {
        const { due } = drawnFor(morningOf(day, { seed }))
        for (const time of due) {
          expect(time - day * DAY).toBeGreaterThanOrEqual(later.comes.from)
          expect(time - day * DAY).toBeLessThan(later.comes.to)
        }
        for (const [i, time] of due.slice(1).entries())
          expect(time - due[i]).toBeGreaterThanOrEqual(later.apart)
      }
  })

  it("are drawn once a day, and are as a saved game can have them", () => {
    const start = morningOf(1, {})
    const drawn = { ...start, ...stepArrivals(world, start, CONFIG) }
    expect(drawn.arrivals.day).toBe(1)
    expect(drawnFor(drawn)).toEqual(drawn.arrivals)
    expect(stateOf(drawn, world)).toBe(drawn)
    const [first, ...others] = drawn.arrivals.due
    const isTaken = (due: readonly number[]) =>
      stateOf({ ...drawn, arrivals: { ...drawn.arrivals, due } }, world) !==
      null
    expect(isTaken(others)).toBe(true)
    expect(isTaken([first - DAY, ...others])).toBe(false)
    expect(isTaken([first, first + later.apart - 1])).toBe(false)
  })

  it("don't change who comes on the first", () => {
    const { arrivals } = beforeAll()
    expect(drawnFor(beforeAll())).toEqual(arrivals)
  })

  it("don't stay long, so that rooms are soon free again", () => {
    const nights = seeds.map((seed) => {
      const start = morningOf(3, { seed })
      const now = { day: 3, came: 3, due: [3 * DAY + 6 * HOUR] }
      const [guest] = stepArrivals(
        world,
        { ...start, random: seed * 7919, arrivals: now },
        CONFIG,
      ).guests
      return guest.checksOut - guest.cameOn
    })
    expect([...new Set(nights)].toSorted()).toEqual([1, 2])
  })
})

describe("the way in", () => {
  /** All mud there ever was on the way to the desk. */
  const mudOf = (start: GameState) => {
    const states = until(world, start, planIs("wait"), { latest: 3 * DAY })
    expect(newGuest(states.at(-1)!)?.place).toEqual(world.desk)
    return states.at(-1)!.mud
  }

  it("is wet in the rain, and leaves a little mud in the lobby", () => {
    const start = before()
    const [came] = until(world, start, planIs("comeIn")).slice(-1)
    expect(newGuest(came)?.wet).toBe(true)
    const mud = mudOf(start)
    expect(mud.length).toBeGreaterThan(0)
    expect(mud.length).toBeLessThanOrEqual(CONFIG.mudPatches)
    for (const patch of mud) expect(roomAt(world, middleOf(patch))).toBe(LOBBY)
  })

  it("leaves less of it over a doormat that was there as they came in", () => {
    const mat = { innOwns: ["doormat" as const] }
    const { patches } = CONFIG.innShop.doormat
    const start = before()
    expect(mudOf({ ...start, ...mat }).length).toBeLessThanOrEqual(patches)
    expect(mudOf(start).length).toBeGreaterThan(patches)
    // Who is on their way in by then still leaves as much as before.
    const came = until(world, start, planIs("comeIn")).at(-1)!
    expect(mudOf({ ...came, ...mat })).toEqual(mudOf(start))
  })

  it("is dry on a day without any", () => {
    const start = at(before(), DAY + comes.from)
    const due = [DAY + comes.from + 1]
    expect(mudOf({ ...start, arrivals: { day: 1, came: 0, due } })).toEqual([])
  })
})

it("greets somebody new on their way in, but wishes them no stay before they have a room", () => {
  const came = until(world, before(), planIs("comeIn")).at(-1)!
  const { id } = newGuest(came)!
  const said = Array.from({ length: 6 }, (_, later) => {
    const state = { ...came, step: came.step + later }
    const tap = { kind: "greet", guest: id } as const
    return greet(state, state.players[0], tap, CONFIG).said?.choice
  })
  expect(said).toContain("goodAfternoon")
  expect(said).not.toContain("enjoyYourStay")
})

describe("how somebody new looks", () => {
  const { looks } = CONFIG.arrivals

  it("is like nobody who is there, for as long as there is a look left", () => {
    const start = createGame(innWorld, { seed: 1, players: ["ann"] })
    const now = comes.from
    const due = Array.from({ length: looks }, () => now)
    const all = stepArrivals(
      innWorld,
      { ...at(start, now), arrivals: { day: 0, came: 0, due } },
      CONFIG,
    ).guests.map(({ look }) => look)
    expect(new Set(all.slice(0, looks - 1)).size).toBe(looks - 1)
    // That of the walk-in from the storm is theirs alone.
    expect(all.filter((look) => look === start.guests[0].look)).toHaveLength(1)
    for (const look of all) expect(look).toBeLessThan(looks)
  })

  it("isn't soon like somebody's who has just left", () => {
    const start = createGame(innWorld, { seed: 1, players: ["ann"] })
    const gone = { ...at(start, comes.from), guests: [] }
    const { guests: came } = stepArrivals(
      innWorld,
      { ...gone, arrivals: { day: 0, came: 0, due: [comes.from] } },
      CONFIG,
    )
    expect(start.guests.map(({ look }) => look)).not.toContain(came[0].look)
  })
})

/** One that is ready. */
const FREE = "room-3"
const BY_DESK = inRoom("lobby", {
  x: 6.3 * CONFIG.unitsPerTile,
  y: 8.9 * CONFIG.unitsPerTile,
})
/** Somebody new at the desk, and Ann in front of it. */
const atDesk = (change: Partial<GameState> = {}): GameState => {
  const waiting = until(world, before(), planIs("wait")).at(-1)!
  return {
    ...waiting,
    players: [{ id: "ann", place: BY_DESK }],
    ...change,
  }
}
/** What Ann does: she picks an answer once it is asked, or nothing. */
const picks =
  (choice: ChoiceId) =>
  (state: GameState): Inputs =>
    toldTo(world, state, "ann")?.choices.includes(choice)
      ? { ann: { ...NO_INPUT, choice } }
      : {}
const linesOf = (states: readonly GameState[]) => [
  ...new Set(states.flatMap(({ players: [ann] }) => ann.talk?.line ?? [])),
]
/** The states as a player gives them the key they carry, and on, until it is so. */
const given = (
  start: GameState,
  room: string,
  isSo: (state: GameState) => boolean,
) => {
  const keys = { ...start.keys, [room]: { kind: "player", id: "ann" } } as const
  const [ann] = start.players
  const players = [{ id: ann.id, place: BY_DESK }]
  const tap = { ...NO_INPUT, interactPressed: true, interactHeld: true }
  const first = tick(world, { ...start, keys, players }, { ann: tap })
  return until(world, first, isSo)
}

describe("somebody new at the desk", () => {
  it("asks for a room as one does by day, not after a night in the storm", () => {
    const states = until(world, atDesk(), ({ players: [ann] }) => !!ann.talk)
    expect(linesOf(states)).toEqual(["needsRoomToday"])
    const { answer: _, ...asked } = newGuest(states.at(-1)!)!
    void _
    const again = { ...states.at(-1)!, guests: [{ ...asked, answer: "none" }] }
    const [ann] = again.players
    const later = { ...again, players: [{ id: ann.id, place: ann.place }] }
    const next = until(
      world,
      later as GameState,
      (state) => !!state.players[0].talk,
    )
    expect(linesOf(next)).toEqual(["needsRoomAgain"])
  })

  it("says nothing of rain if it was dry as they came", () => {
    const wet = atDesk()
    expect(newGuest(wet)!.wet).toBe(true)
    const dry = {
      ...wet,
      guests: wet.guests.map((guest) => ({ ...guest, wet: false })),
    }
    const states = until(world, dry, ({ players: [ann] }) => !!ann.talk)
    expect(linesOf(states)).toEqual(["needsRoomByDay"])
  })

  it("is turned away with a word of their own, and is gone for good", () => {
    const states = until(world, atDesk(), ({ guests }) => guests.length === 0, {
      inputs: picks("noRoomTonight"),
    })
    expect(linesOf(states)).toEqual(["needsRoomToday", "turnedAwayToday"])
    const ways = states.flatMap(({ guests }) => guests.map(({ plan }) => plan))
    expect([...new Set(ways)]).toEqual(["wait", "leave"])
  })

  it("leaves too if nobody ever comes", () => {
    const nobody = [{ id: "ann", place: world.rooms[FREE].markers.entrance }]
    const states = until(
      world,
      atDesk({ players: nobody }),
      ({ guests }) => guests.length === 0,
    )
    const [{ personality }] = states[0].guests
    const { patience } = CONFIG.personalities[personality]
    const waits = minutesOf(states.at(-1)!) - minutesOf(states[0])
    expect(waits).toBeGreaterThanOrEqual(patience)
  })

  it("thanks for a key without a word of sleep, and stays up until the evening", () => {
    const start = atDesk()
    // To the end of their day, which is after midnight
    const states = given(
      start,
      FREE,
      (state) => minutesOf(state) >= DAY + CONFIG.newDay - 1,
    )
    expect(linesOf(states)).toEqual(["assignedToday"])
    const all = states.map((state) => newGuest(state)!)
    expect(all.at(-1)).toMatchObject({ plan: "stay", room: FREE, cameOn: 0 })
    const slept = states.findIndex((state) => isAsleep(newGuest(state)!))
    expect(minutesOf(states[slept])).toBeGreaterThan(20 * HOUR)
    expect(all.slice(0, slept).some(({ doing }) => doing !== undefined)).toBe(
      true,
    )
    // They stay in until the next day.
    for (const each of all) {
      expect(isDownstairs(each)).toBe(false)
      expect(each.outing).toBeUndefined()
    }
  })

  it("complains of a room that isn't ready, and is glad once it is", () => {
    const master = "room-1"
    const start = atDesk()
    const back = given(start, master, planIs("complain")).at(-1)!
    expect(newGuest(back)!.room).toBe(master)
    // Another one
    const moved = given(back, FREE, planIs("walk"))
    expect(linesOf(moved.slice(-1))).toEqual(["reassignedToday"])
    // Or the same, made up meanwhile
    const ready = {
      fixtures: allDone(back.fixtures),
      litter: Object.fromEntries(
        Object.keys(back.litter).map((id) => [id, { kind: "putAway" }]),
      ),
    } as Pick<GameState, "fixtures" | "litter">
    const settled = until(world, { ...back, ...ready }, planIs("stay"), {
      inputs: picks("roomIsReady"),
    }).at(-1)!
    const { place } = newGuest(settled)!
    const visited = { ...settled, players: [{ id: "ann", place }] }
    expect(
      startTalk(visited, "ann", newGuest(settled)!.id, 0, CONFIG),
    ).toMatchObject({ players: [{ talk: { line: "isBetterToday" } }] })
    const fine = {
      ...visited,
      guests: visited.guests.map((each) => ({ ...each, wrong: null })),
    }
    expect(
      startTalk(fine, "ann", newGuest(settled)!.id, 0, CONFIG),
    ).toMatchObject({
      players: [{ talk: { line: "settledInToday" } }],
    })
  })
})

describe("the rooms to offer somebody new", () => {
  /** What Ann can offer, with these rooms had by others, who are in them. */
  const offers = (
    taken: readonly string[],
    /** Those whose bed isn't made. */
    unmade: readonly string[] = [],
  ) => {
    const [guest] = atDesk().guests
    const others = taken.map((room): Guest => ({
      ...{ ...guest, id: room, plan: "stay", room, waited: 0 },
      place: world.guestRooms[room].guestDestination,
    }))
    const desk = atDesk({ guests: [guest, ...others] })
    const beds = unmade.map((room) => bedOf(world, room)!.id)
    const fixtures = { ...allDone(desk.fixtures) }
    for (const bed of beds) fixtures[bed] = { done: false, work: 0 }
    const litter = Object.fromEntries(
      Object.keys(desk.litter).map((id) => [id, { kind: "putAway" }] as const),
    )
    const start: GameState = { ...desk, fixtures, litter }
    const asked = until(
      world,
      start,
      (state) => (toldTo(world, state, "ann")?.choices.length ?? 0) > 0,
    ).at(-1)!
    return {
      choices: toldTo(world, asked, "ann")!.choices,
      room: roomToOffer(world, asked),
    }
  }
  const master = "room-1"

  it("are Room 5 while it is free, and then another that is", () => {
    expect(offers([master]).choices).toEqual(["offerRoom5", "noRoomTonight"])
    const { choices, room } = offers([master, "room-5", "room-2"])
    expect(choices).toEqual(["offerRoom", "noRoomTonight"])
    expect(["room-3", "room-4"]).toContain(room)
  })

  it("are one that is ready, rather than Room 5 while that isn't", () => {
    const { choices, room } = offers([master, "room-2"], ["room-3", "room-5"])
    expect(choices).toEqual(["offerRoom", "noRoomTonight"])
    expect(room).toBe("room-4")
    const none = offers([master], ["room-2", "room-3", "room-4", "room-5"])
    expect(none.choices).toEqual(["offerRoom5", "noRoomTonight"])
  })

  it("are the master bedroom too, unless somebody has it", () => {
    expect(offers(["room-5"]).choices).toEqual([
      ...["offerRoom", "offerMaster", "letThemChoose", "noRoomTonight"],
    ])
    const others = Object.keys(world.guestRooms).filter(
      (room) => room !== master,
    )
    expect(offers(others).choices).toEqual([
      ...["offerMaster", "letThemChoose", "noRoomTonight"],
    ])
  })

  it("are none in a full inn", () => {
    expect(offers(Object.keys(world.guestRooms)).choices).toEqual([
      "noRoomTonight",
    ])
  })
})

describe("somebody new, in a state from outside", () => {
  const came = until(world, before(), planIs("comeIn")).at(-1)!
  const waiting = atDesk()
  const settled = given(waiting, FREE, planIs("stay")).at(-1)!
  const isTaken = (state: GameState) => stateOf(state, world) !== null

  it("is taken at every stage of coming in", () => {
    for (const state of [came, waiting, settled])
      expect(isTaken(state)).toBe(true)
    for (const state of until(world, came, planIs("wait")))
      expect(isTaken(state)).toBe(true)
  })

  it.each<[string, GameState, Partial<Guest>]>([
    ["comes in with a room", came, { room: FREE }],
    ["comes in with something wrong", came, { wrong: "bed" }],
    [
      "comes in, but was there as the game began",
      came,
      { cameLater: undefined },
    ],
    ["comes in with an answer", came, { answer: "told" }],
    ["was there before as well", settled, { wasHere: true }],
    ["is upset as they come in", came, { doing: { upset: 3 } }],
    ["is upset as they wait for a room", waiting, { doing: { upset: 3 } }],
    [
      "leaves without a room, but is upset in it",
      waiting,
      { plan: "leave", doing: { upset: 3 } },
    ],
    [
      "was promised a room, but has one",
      settled,
      { plan: "complain", wrong: "bed", answer: "letDown" },
    ],
    ["came tomorrow", settled, { cameOn: 1, checksOut: 3 }],
    ["came before the game", settled, { cameOn: -1 }],
    ["is one more than have come", waiting, { id: "guest-2" }],
    ["is called otherwise", waiting, { id: "gus" }],
    ["looks like nobody", waiting, { look: CONFIG.keepsakes.look + 1 }],
  ])("is refused who %s", (_, state, change) => {
    const {
      guests: [guest],
    } = state
    const other = Object.fromEntries(
      Object.entries({ ...guest, ...change }).filter(
        ([, is]) => is !== undefined,
      ),
    ) as Guest
    expect(isTaken(state)).toBe(true)
    expect(isTaken({ ...state, guests: [other] })).toBe(false)
  })

  it("comes at a time at which one does, one after another, and no more than do", () => {
    const { due } = beforeAll().arrivals
    const later = (arrivals: GameState["arrivals"]) =>
      isTaken({ ...before(), arrivals })
    expect(later({ day: 0, came: 0, due })).toBe(true)
    expect(later({ day: 0, came: 0, due: [] })).toBe(true)
    expect(later({ day: 0, came: 0, due: [comes.from - 1] })).toBe(false)
    // As late as others may be held back: see disasters.test.ts.
    expect(later({ day: 0, came: 0, due: [CONFIG.firstDay.pileUp] })).toBe(true)
    expect(later({ day: 0, came: 0, due: [CONFIG.firstDay.quiet] })).toBe(false)
    expect(later({ day: 0, came: 1, due })).toBe(false)
    const { from } = comes
    const four = [0, 1, 2, 3].map((which) => from + which * apart)
    expect(later({ day: 0, came: 0, due: four.slice(1) })).toBe(true)
    expect(later({ day: 0, came: 0, due: four })).toBe(false)
    expect(later({ day: 0, came: 0, due: [from, from + apart - 1] })).toBe(
      false,
    )
  })
})

describe("more than one at the desk", () => {
  /** So many new ones at once. */
  const rowOf = (count: number) => {
    const due = Array.from({ length: count }, () => comes.from)
    return until(
      world,
      { ...before(), arrivals: { day: 0, came: 0, due } },
      ({ guests }) =>
        guests.length === count && guests.every(({ plan }) => plan === "wait"),
    ).at(-1)!
  }
  const inARow = rowOf(2)
  const [one, other] = inARow.guests
  /** Right in front of them. */
  const facing = ({ place }: Guest): Place => ({
    ...place,
    y: place.y + CONFIG.unitsPerTile,
  })

  it("each have a spot of their own along the front of it", () => {
    const { guests } = rowOf(3)
    const spots = guests.map(({ place }) => `${place.x},${place.y}`)
    expect(new Set(spots).size).toBe(3)
    const { x } = turnAtDesk(world)!
    for (const guest of guests) {
      expect(counterOf(world, guest)).not.toBeNull()
      // Clear of the way to the front door
      expect(Math.abs(guest.place.x - x)).toBeGreaterThan(CONFIG.guestSize)
    }
  })

  it("each get the key of who serves them, both in the same step", () => {
    const keys = {
      ...inARow.keys,
      "room-3": { kind: "player", id: "ann" },
      "room-4": { kind: "player", id: "bob" },
    } as const
    const start: GameState = {
      ...{ ...inARow, keys },
      players: [
        { id: "ann", place: facing(other) },
        { id: "bob", place: facing(one) },
      ],
    }
    const tap = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    // They tap as they let go.
    const next = frozenTick(world, start, { ann: tap, bob: tap })
    const { guests, keys: held, payments } = frozenTick(world, next, {})
    expect(guests.map(({ id, room }) => [id, room])).toEqual([
      [one.id, "room-4"],
      [other.id, "room-3"],
    ])
    expect(held["room-3"]).toEqual({ kind: "guest", id: other.id })
    expect(held["room-4"]).toEqual({ kind: "guest", id: one.id })
    expect(payments).toEqual([])
  })

  it("make room for who comes in between them and one who checks out", () => {
    const waiting = atDesk({ players: [] })
    const [first] = waiting.guests
    const { cameLater: _, ...was } = first
    void _
    const goer: Guest = {
      ...{ ...was, id: "pat", wasHere: true, plan: "bringKey" },
      ...{ room: FREE, waited: 0, cameOn: -1, checksOut: 0 },
      place: world.guestRooms[FREE].guestDestination,
    }
    const start: GameState = {
      ...waiting,
      guests: [first, goer],
      keys: { ...waiting.keys, [FREE]: { kind: "guest", id: "pat" } },
      arrivals: { day: 0, came: 1, due: [minutesOf(waiting)] },
      players: [{ id: "ann", place: world.rooms["room-1"].markers.entrance }],
    }
    const all = until(
      world,
      start,
      ({ guests }) =>
        guests.length === 3 && guests.every((each) => isAtFrontDesk(each)),
    ).at(-1)!
    const spots = all.guests.map(({ place }) => `${place.x},${place.y}`)
    expect(new Set(spots).size).toBe(3)
    for (const guest of all.guests)
      expect(counterOf(world, guest)).not.toBeNull()
  })
})

describe("three who come for two rooms", () => {
  const FREE_ONES = ["room-3", "room-4"]
  const taken = Object.keys(world.guestRooms).filter(
    (room) => !FREE_ONES.includes(room),
  )
  const start = beforeAll()
  const { cameLater: _, ...was } = newGuest(atDesk())!
  void _
  const others = taken.map((room): Guest => ({
    ...{ ...was, id: `in-${room}`, wasHere: true, plan: "stay" },
    ...{ room, waited: 0, cameOn: -1, wet: false },
    place: world.guestRooms[room].guestDestination,
  }))
  const heldBy = (id: string) => ({ kind: "guest", id }) as const
  const nobodyYet: GameState = {
    ...{ ...start, guests: others },
    keys: {
      ...start.keys,
      ...Object.fromEntries(
        taken.map((room) => [room, heldBy(`in-${room}`)] as const),
      ),
    },
  }
  const AWAY = world.rooms["manager-room"].markers.entrance

  it.each([[["ann"]], [["ann", "bob"]]])(
    "has the last turned away as the inn is full, at no cost, with %j there",
    (names) => {
      const tap = { ...NO_INPUT, interactPressed: true, interactHeld: true }
      let state: GameState = {
        ...nobodyYet,
        players: names.map((id) => ({ id, place: AWAY })),
      }
      const waits = (id: string) => (now: GameState) =>
        now.guests.some((guest) => guest.id === id && guest.plan === "wait")
      const isGuest = (which: number) => (guest: Guest) =>
        guest.id === `guest-${which + 1}`
      /** One of them serves the guest, by turns, while any other is elsewhere. */
      const facedBy = (which: number, now: GameState): GameState => {
        const { place } = now.guests.find(isGuest(which))!
        return {
          ...now,
          players: names.map((id, i) => ({
            id,
            place:
              i === which % names.length
                ? { ...place, y: place.y + CONFIG.unitsPerTile }
                : AWAY,
          })),
        }
      }
      for (const [which, room] of FREE_ONES.entries()) {
        const id = `guest-${which + 1}`
        const server = names[which % names.length]
        state = facedBy(which, until(world, state, waits(id)).at(-1)!)
        const keys = {
          ...state.keys,
          [room]: { kind: "player", id: server } as const,
        }
        state = tick(
          world,
          tick(world, { ...state, keys }, { [server]: tap }),
          {},
        )
        expect(state.keys[room]).toEqual(heldBy(id))
      }
      const { keys } = state
      state = facedBy(2, until(world, state, waits("guest-3")).at(-1)!)
      const [server] = names
      const states = until(
        world,
        state,
        ({ guests }) => !guests.some(isGuest(2)),
        {
          inputs: (now): Inputs => {
            const { choices = [] } = toldTo(world, now, server) ?? {}
            return choices.length > 0
              ? { [server]: { ...NO_INPUT, choice: choices[0] } }
              : {}
          },
        },
      )
      const told = states.flatMap((now) => toldTo(world, now, server) ?? [])
      const offered = new Set(told.flatMap(({ choices }) => choices))
      expect([...offered]).toEqual(["noRoomTonight"])
      expect([...new Set(told.map(({ line }) => line))]).toEqual([
        ...["needsRoomToday", "turnedAwayFull"],
      ])
      const last = states.at(-1)!
      expect(last.keys).toEqual(keys)
      expect(last.payments).toEqual([])
      expect(last.guests).toHaveLength(others.length + FREE_ONES.length)
    },
  )
})

describe("the last room, offered to two", () => {
  const LAST = "room-4"
  /** Everybody else, each in a room of their own, with its key. */
  const taken = Object.keys(world.guestRooms).filter((room) => room !== LAST)
  const start = atDesk()
  const [first] = start.guests
  const { cameLater: _, ...was } = first
  void _
  const others = taken.map((room): Guest => ({
    ...{ ...was, id: `in-${room}`, wasHere: true, plan: "stay" },
    ...{ room, waited: 0, cameOn: -1, wet: false },
    place: world.guestRooms[room].guestDestination,
  }))
  /** The walk-in from the storm, who has waited until now. */
  const second: Guest = {
    ...{ ...was, id: "guest", answer: "given", cameOn: 0 },
    place: { ...first.place, x: first.place.x - 2 * CONFIG.unitsPerTile },
  }
  const heldBy = (id: string) => ({ kind: "guest", id }) as const
  const facing = ({ place }: Guest): Place => ({
    ...place,
    y: place.y + CONFIG.unitsPerTile,
  })
  const AWAY = world.rooms["manager-room"].markers.entrance
  const other = ({ guests }: GameState) =>
    guests.find(({ id }) => id === second.id)
  /** Both wait for the key, which Ann carries. */
  const promised = (names: readonly string[]): GameState => ({
    ...start,
    guests: [{ ...first, answer: "given" }, second, ...others],
    keys: {
      ...start.keys,
      ...Object.fromEntries(
        taken.map((room) => [room, heldBy(`in-${room}`)] as const),
      ),
      [LAST]: { kind: "player", id: "ann" },
    },
    players: names.map((id) => ({
      id,
      place: facing(id === "ann" ? first : second),
    })),
  })
  /** The states as Ann gives the first of them the key, until something is so. */
  const servedUntil = (
    names: readonly string[],
    isSo: (state: GameState) => boolean,
    choice?: ChoiceId,
    change: Partial<GameState> = {},
  ) => {
    const tap = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    const tapped = tick(world, promised(names), { ann: tap })
    const served = { ...tick(world, tapped, {}), ...change }
    expect(served.keys[LAST]).toEqual(heldBy(first.id))
    return until(world, served, isSo, {
      inputs: (state) =>
        Object.fromEntries(
          names.flatMap((id) =>
            choice && toldTo(world, state, id)?.choices.includes(choice)
              ? [[id, { ...NO_INPUT, choice }]]
              : [],
          ),
        ),
    })
  }
  const isGone = (state: GameState) => other(state) === undefined

  const ONE_OR_TWO = [[["ann"]], [["ann", "bob"]]]

  it.each(ONE_OR_TWO)(
    "has who doesn't get it ask for it, to be turned away, with %j there",
    (names) => {
      const states = servedUntil(names, isGone, "noRoomTonight")
      const lines = states.flatMap(({ players }) =>
        players.flatMap(({ talk }) =>
          talk?.guest === second.id ? talk.line : [],
        ),
      )
      expect([...new Set(lines)]).toEqual(["asksForPromised", "turnedAway"])
      expect(states.at(-1)!.keys[LAST]).toEqual(heldBy(first.id))
      expect(states.at(-1)!.guests).toHaveLength(others.length + 1)
    },
  )

  it.each(ONE_OR_TWO)(
    "has them leave in the end if nobody tells them, with %j elsewhere",
    (names) => {
      const players = names.map((id) => ({ id, place: AWAY }))
      const states = servedUntil(names, isGone, undefined, { players })
      const waited = states.filter((state) => other(state)?.plan === "wait")
      const { patience } = CONFIG.personalities[second.personality]
      expect(waited.length / MINUTE_STEPS).toBeCloseTo(patience, 0)
    },
  )

  it("can be offered until the other player gives it away", () => {
    const { answer: __, ...asks } = second
    void __
    const both = promised(["bob", "ann"])
    const asked = until(
      world,
      {
        ...both,
        guests: [{ ...first, answer: "given" }, asks, ...others],
        keys: { ...both.keys, [LAST]: { kind: "player", id: "bob" } },
        players: [
          { id: "ann", place: facing(second) },
          { id: "bob", place: facing(first) },
        ],
      },
      (state) => !!toldTo(world, state, "ann")?.choices.includes("offerRoom"),
    ).at(-1)!
    const offers = { ann: { ...NO_INPUT, choice: "offerRoom" } } as const
    const offered = tick(world, asked, offers)
    expect(offered.players[0].talk?.line).toBe("willWait")
    expect(other(offered)?.answer).toBe("given")

    const tap = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    const given = tick(world, tick(world, asked, { bob: tap }), {})
    expect(given.keys[LAST]).toEqual(heldBy(first.id))
    const late = tick(world, given, offers)
    expect(late.players[0]).toEqual(given.players[0])
    expect(other(late)?.answer).toBeUndefined()
  })

  it("is promised to them again once one is free, and they wait for that", () => {
    const players = [{ id: "ann", place: AWAY }]
    const isLetDown = (state: GameState) => (other(state)?.unanswered ?? 0) > 9
    const lost = servedUntil(["ann"], isLetDown, undefined, { players }).at(-1)!
    const free = {
      ...lost,
      guests: lost.guests.filter(({ room }) => room !== "room-3"),
      keys: { ...lost.keys, "room-3": "rack" },
    } as const
    const by = { ...free, players: [{ id: "ann", place: facing(second) }] }
    const later = until(
      world,
      by,
      (state) => minutesOf(state) >= minutesOf(lost) + HOUR,
    )
    expect(other(later.at(-1)!)).toMatchObject({
      ...{ plan: "wait", unanswered: other(lost)!.unanswered },
    })
    expect(linesOf(later)).toEqual([])
  })

  it("goes on the same from a save, before and after somebody else gets it", () => {
    const isLetDown = (state: GameState) => (other(state)?.unanswered ?? 0) > 9
    const players = [{ id: "ann", place: AWAY }]
    const states = servedUntil(["ann"], isLetDown, undefined, { players })
    for (const stage of [promised(["ann"]), states[0], states.at(-1)!]) {
      const read = readSave(writeSave(stage), { world })
      if (!read.ok) throw new Error("It can't be read")
      const to = minutesOf(stage) + 3 * HOUR
      const isOver = (state: GameState) => minutesOf(state) >= to
      const again = until(world, read.state, isOver).at(-1)
      expect(again).toEqual(until(world, stage, isOver).at(-1))
    }
  })
})

describe("a game saved while somebody new comes in", () => {
  it("goes on the same from there, at every stage", () => {
    const start = atDesk()
    const served = given(start, FREE, planIs("stay"))
    const stages = [
      before(),
      until(world, before(), planIs("comeIn")).at(-1)!,
      start,
      served[0],
      served.at(-1)!,
    ]
    for (const stage of stages) {
      const read = readSave(writeSave(stage), { world })
      if (!read.ok) throw new Error("It can't be read")
      const to = minutesOf(stage) + 3 * HOUR
      const isOver = (state: GameState) => minutesOf(state) >= to
      const again = until(world, read.state, isOver).at(-1)
      expect(again).toEqual(until(world, stage, isOver).at(-1))
    }
  })
})

it("has as many come on a day as there are rooms in a big inn, closer together", () => {
  const { later } = CONFIG.arrivals
  for (const count of [1, 5, 15, 50, 1000]) {
    const { due } = drawTimes(0, count, later, 7)
    expect(due).toHaveLength(count)
    expect(due).toEqual(due.toSorted((one, other) => one - other))
    expect(due[0]).toBeGreaterThanOrEqual(later.comes.from)
    expect(due.at(-1)).toBeLessThanOrEqual(later.comes.to)
  }
})
