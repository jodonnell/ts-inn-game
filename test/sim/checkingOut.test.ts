import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isOffFeet } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { wrongIn } from "@/src/sim/faults"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isLoose } from "@/src/sim/mice"
import { amountFor } from "@/src/sim/money"
import { patienceOf } from "@/src/sim/personalities"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, isStayingOn, starsOf } from "@/src/sim/stays"
import { keyToGive, toldTo } from "@/src/sim/talking"
import { roomAt, type Place } from "@/src/sim/world"
import { BY_GUEST, IN_LOBBY } from "../ui/inn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, FREE, HOUR, minutesOf, until } from "./saturday"
import { withoutSally } from "./withoutSally"
import { fitting } from "./tired"
import { dusted } from "../dusted"
import { isReadyToGive } from "@/src/sim/freeRooms"
import { counterOf } from "@/src/sim/standing"

const { checkOut, wakeToCheckOut } = CONFIG
/** Without Sally, who would go through doors and make up rooms meanwhile. */
const world = withoutSally(innWorld)
const night = fridayNight(world)
/** Before anyone wakes that morning */
const SATURDAY = DAY + wakeToCheckOut.from - 5
const dawn = at(night, SATURDAY)
/** Those who go that day, and those who don't. */
const goers = night.guests.filter(({ checksOut }) => checksOut === 1)
const stayers = night.guests.filter(({ checksOut }) => checksOut > 1)
const guestOf = ({ guests }: GameState, { id }: Pick<Guest, "id">) =>
  guests.find((guest) => guest.id === id)
/** Everyone who is to check out that day waits at the desk, or has gone. */
const areAllDown = (state: GameState) =>
  goers.every((goer) => {
    const plan = guestOf(state, goer)?.plan
    return plan !== "stay" && plan !== "bringKey"
  })

describe("a guest on their last morning", () => {
  const states = until(world, dawn, areAllDown)

  it("wakes in time, at the latest as the first go down", () => {
    expect(goers).toHaveLength(4)
    for (const goer of goers) {
      const woke = states.find(
        (state) => guestOf(state, goer)?.doing !== "sleeping",
      )!
      expect(minutesOf(woke) - DAY).toBeLessThanOrEqual(checkOut.from + 1)
    }
  })

  it("goes down at a time of their own, well before check-out ends", () => {
    const times = goers.map((goer) => {
      const went = states.find(
        (state) => guestOf(state, goer)?.plan === "bringKey",
      )!
      return minutesOf(went) - DAY
    })
    expect(Math.min(...times)).toBeGreaterThanOrEqual(checkOut.from)
    expect(Math.max(...times)).toBeLessThanOrEqual(checkOut.to + 5)
    expect(new Set(times.map(Math.floor)).size).toBe(goers.length)
    expect(checkOut.to).toBeLessThan(checkOut.until)
    expect(checkOut.until).toBe(11 * HOUR)
  })

  it("doesn't go down with another, but a good while before or after them", () => {
    for (let seed = 0; seed < 25; seed += 1) {
      const start = at(fridayNight(world, { seed }), SATURDAY)
      const isPlanned = ({ checkOutAt }: Guest) => checkOutAt !== undefined
      const planned = until(
        world,
        start,
        ({ guests }) => guests.filter(isPlanned).length === goers.length,
      ).at(-1)!
      const times = planned.guests
        .flatMap(({ checkOutAt }) => checkOutAt ?? [])
        .toSorted((one, other) => one - other)
      expect(times[0]).toBeGreaterThanOrEqual(DAY + checkOut.from)
      expect(times.at(-1)).toBeLessThan(DAY + checkOut.to)
      for (const [i, time] of times.slice(1).entries())
        expect(time - times[i], `seed ${seed}`).toBeGreaterThanOrEqual(
          checkOut.apart,
        )
    }
    expect(checkOut.apart).toBe(20)
  })

  it("knows of one who gets up at the same moment as they do", () => {
    const alarm = DAY + wakeToCheckOut.from
    for (let seed = 0; seed < 25; seed += 1) {
      const start = at(fridayNight(world, { seed }), SATURDAY)
      const guests = start.guests
        .filter(({ checksOut }) => checksOut === 1)
        .slice(0, 2)
        .map((guest) => ({ ...guest, alarm }))
      const up = until(world, { ...start, guests }, (state) =>
        state.guests.some(({ checkOutAt }) => checkOutAt !== undefined),
      ).at(-1)!
      const [one, other] = up.guests.map(({ checkOutAt }) => checkOutAt!)
      expect(Math.abs(one - other), `seed ${seed}`).toBeGreaterThanOrEqual(
        checkOut.apart,
      )
    }
  })

  it("walks to the counter in the lobby, and shuts the doors behind them", () => {
    for (const goer of goers) {
      const own = states.flatMap((state) => guestOf(state, goer) ?? [])
      const there = own.find(({ plan }) => plan === "checkOut")!
      expect(counterOf(world, there)).not.toBeNull()
      const rooms = new Set(
        own
          .filter(({ plan }) => plan === "bringKey" || plan === "checkOut")
          .map(({ place }) => roomAt(world, place)),
      )
      expect([...rooms]).toEqual([goer.room, "hallway", "lobby"])
      expect(own.filter(isOffFeet).every(({ plan }) => plan === "stay")).toBe(
        true,
      )
    }
    const { doors } = states.at(-1)!
    for (const { room } of goers)
      expect(doors[`hallway/${room}`], room!).toBe(false)
  })

  it("isn't one who stays longer, or the same guest a day before", () => {
    expect(stayers).toHaveLength(1)
    const [stayer] = stayers
    // They may go out for a while.
    for (const state of states)
      expect(isStayingOn(guestOf(state, stayer)!)).toBe(true)
    const friday = until(
      world,
      at(night, checkOut.from),
      (state) => minutesOf(state) >= checkOut.until,
    )
    for (const { guests } of friday)
      expect(guests.every(({ plan }) => plan === "stay")).toBe(true)
  })

  it("makes states that others take", () => {
    for (const state of states.filter((_, index) => index % 10 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it("isn't disturbed by who comes into the room they left", () => {
    const [goer] = goers.filter(({ room }) => room !== FREE)
    const gone = states.find(
      (state) =>
        guestOf(state, goer)?.plan === "bringKey" &&
        roomAt(world, guestOf(state, goer)!.place) === "hallway",
    )!
    const place = world.guestRooms[goer.room!].guestDestination
    const [, next] = until(
      world,
      { ...gone, players: [{ id: "ann", place }] },
      ({ step }) => step > gone.step,
    )
    expect(guestOf(next, goer)?.disturbed).toBeUndefined()
  })
})

const { roomPrices } = CONFIG
/** One of those who go, as they get to the desk, with nobody else down there. */
const [LEAVER] = goers.filter(({ wasHere }) => wasHere)
const atDesk = until(
  world,
  {
    ...{ ...dawn, guests: [guestOf(dawn, LEAVER)!, ...stayers] },
    keys: Object.fromEntries(
      Object.entries(dawn.keys).map(([room, holder]) => [
        room,
        [LEAVER, ...stayers].some((guest) => guest.room === room)
          ? holder
          : "rack",
      ]),
    ),
  },
  (state) => guestOf(state, LEAVER)!.plan === "checkOut",
).at(-1)!
const ROOM = LEAVER.room!
const BILL = (LEAVER.checksOut - LEAVER.cameOn) * roomPrices[ROOM]

type Someone = Partial<GameState["players"][number]>
const withPlayers = (
  state: GameState,
  players: Readonly<Record<string, Someone & { place: Place }>>,
): GameState => ({
  ...state,
  players: Object.entries(players).map(([id, each]) => ({ id, ...each })),
})
const withLeaver = (state: GameState, change: Partial<Guest>): GameState => ({
  ...state,
  guests: state.guests.map((guest) =>
    guest.id === LEAVER.id ? { ...guest, ...change } : guest,
  ),
})
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const pick = (choice: PlayerInput["choice"]): PlayerInput => ({
  ...{ ...NO_INPUT, choice },
})
/** The last step before the one who checks out has been thanked, by themselves. */
const heardOut = (start: GameState) =>
  until(world, start, ({ payments }) => payments.length > 0).at(-2)!
const PAID = { guest: LEAVER.id, room: ROOM, fullPrice: BILL }

describe("a guest who checks out at the desk", () => {
  const alone = withPlayers(atDesk, { ann: { place: BY_GUEST } })
  const talking = heardOut(alone)

  it("starts on it by themselves with who is near, who has nothing to pick", () => {
    expect(step(alone).players[0].talk).toEqual({
      ...{ guest: LEAVER.id, line: "checksOut", since: alone.step + 1 },
    })
    expect(toldTo(world, talking, "ann")).toEqual({
      ...{ line: "checksOut", choices: [] },
    })
  })

  it("can't be put off", () => {
    const next = step(talking, { ann: pick("rightWithYou") })
    expect(guestOf(next, LEAVER)?.answer).not.toBe("told")
    expect(next.payments).toHaveLength(1)
  })

  it("is thanked by itself once they have said it, and gives the key and the money", () => {
    expect(talking.payments).toEqual([])
    const next = step(talking)
    expect(next.players[0].said).toEqual({
      ...{ choice: "thankThem", since: next.step },
    })
    expect(next.keys[ROOM]).toEqual({ kind: "player", id: "ann" })
    expect(next.payments).toEqual([
      {
        ...{ ...PAID, amount: BILL, stars: CONFIG.stars.ready, reasons: [] },
        paidAt: next.step,
      },
    ])
    expect(stateOf(next, world)).toBe(next)
  })

  it("pays for all their nights, since the day they came", () => {
    // They came the night before the game starts.
    const amounts = [1, 2, 5].map((nights) => {
      const start = withLeaver(talking, { cameOn: 1 - nights })
      return step(start).payments[0].amount
    })
    expect(amounts).toEqual(
      [1, 2, 5].map((nights) => nights * roomPrices[ROOM]),
    )
    expect(LEAVER.cameOn).toBe(-1)
  })

  it.each<[string, Partial<Guest>]>([
    ["more after a stay better than that", { madeUp: true }],
    ["all of it after one with a room that was simply ready", {}],
    ["less after a worse one", { disturbed: true }],
    ["even less if they were woken", { woken: 1 }],
    ["the least if all went wrong", { woken: 5 }],
  ])("pays by their stars: %s, once, with two beside them", (_, change) => {
    const both = withPlayers(atDesk, {
      ann: { place: BY_GUEST },
      bob: { place: BY_GUEST },
    })
    const start = withLeaver(both, change)
    const all = until(world, start, isGone(LEAVER))
    const stars = starsOf({ ...LEAVER, ...change }, CONFIG)
    expect(all.at(-1)!.payments).toMatchObject([
      {
        ...{ guest: LEAVER.id, stars, fullPrice: BILL },
        amount: Math.round((BILL * CONFIG.paysPercent[stars]) / 100),
      },
    ])
    expect(stateOf(all.at(-1), world)).toBe(all.at(-1))
  })

  it("hangs up the key of a room that is kept for somebody else", () => {
    const { [ROOM]: room } = world.guestRooms
    const kept = { ...room, reservedOn: 1 }
    const guestRooms = { ...world.guestRooms, [ROOM]: kept }
    const booked = { ...world, guestRooms }
    const next = frozenTick(booked, talking, { ann: pick("thankThem") })
    expect(next.keys[ROOM]).toBe("rack")
    expect(next.payments).toHaveLength(1)
  })

  it("hangs the key up themselves if the player has another", () => {
    const keys = {
      ...talking.keys,
      [FREE]: { kind: "player", id: "ann" },
    } as const
    const next = step({ ...talking, keys })
    expect(next.keys).toEqual({ ...keys, [ROOM]: "rack" })
    expect(next.payments).toHaveLength(1)
  })

  it("pays once, with two beside them", () => {
    const both = heardOut(
      withPlayers(atDesk, {
        ann: { place: BY_GUEST },
        bob: { place: BY_GUEST },
      }),
    )
    for (const players of [both.players, both.players.toReversed()]) {
      let state: GameState = { ...both, players }
      for (let i = 0; i < 200; i += 1) state = step(state)
      expect(state.payments).toHaveLength(1)
      const holders = Object.values(state.keys).filter(
        (holder) => holder !== "rack" && holder.kind === "player",
      )
      expect(holders).toEqual([{ kind: "player", id: "ann" }])
    }
  })

  it.each<[LineId, Partial<Guest>]>([
    ["goodbyeHappy", {}],
    ["goodbye", { ignored: true }],
    ["goodbyeUnhappy", { woken: 1 }],
  ])("says %s, by how happy they were: %o", (line, change) => {
    const start = withLeaver(talking, change)
    const next = step(start)
    expect(next.players[0].talk?.line).toBe(line)
    // Which stays the same to the end
    const before = happinessOf(guestOf(start, LEAVER)!)
    expect(happinessOf(guestOf(next, LEAVER)!)).toBe(before)
  })

  it("stays to say it, and leaves by the front door for good", () => {
    const answered = step(talking)
    const said = until(world, answered, ({ players: [ann] }) => !ann.talk)
    const { place } = guestOf(talking, LEAVER)!
    for (const state of said.slice(0, -1))
      expect(guestOf(state, LEAVER)!.place).toEqual(place)
    const going = until(world, said.at(-1)!, (state) => !guestOf(state, LEAVER))
    const rooms = going.flatMap((state) => {
      const guest = guestOf(state, LEAVER)
      return guest ? [roomAt(world, guest.place)] : []
    })
    expect([...new Set(rooms)]).toEqual(["lobby", "street"])
    // Those they went by: others may be on their way elsewhere.
    for (const { id } of world.rooms.lobby.doors)
      expect(going.at(-1)!.doors[id], id).toBe(atDesk.doors[id])
    // Nobody can stop them on their way.
    const ann = { id: "ann", place: guestOf(going[5], LEAVER)!.place }
    const { tap } = interactionsOf(world, going[5], ann, CONFIG)
    expect(tap?.kind).not.toBe("talk")
    expect(going.every(({ players }) => !players[0].talk)).toBe(true)
  })

  it("leaves the bed used, and the room for somebody else", () => {
    const bed = world.rooms[ROOM].fixtures.find(({ type }) => type === "bed")!
    expect(dawn.fixtures[bed.id].done).toBe(true)
    const next = step(talking)
    // The bed, and the towels in the bathroom
    expect(wrongIn(world, next, ROOM)).toBe("bed")
    const towels = world.rooms[ROOM].litter.find(
      ({ kind }) => kind === "towels",
    )!
    expect(next.litter[towels.id]).toEqual({ kind: "used" })
    expect(next.fixtures[bed.id]).toEqual({
      ...{ done: false, work: 0, linen: "used" },
    })
    const made = {
      ...next,
      fixtures: { ...next.fixtures, [bed.id]: { done: true, work: 0 } },
    }
    expect(isReadyToGive(world, talking, ROOM)).toBe(false)
    const [walkIn] = createGame(world, { seed: 1, players: [] }).guests
    const guests = [...made.guests, walkIn]
    const isFull = {
      ...made,
      guests: guests.filter(({ room }) => room !== FREE),
    }
    expect(keyToGive(isFull, "ann", walkIn.id)).toBe(ROOM)
  })

  it("leaves the bed as it is while who shares the room is only out for a while", () => {
    const bed = world.rooms[ROOM].fixtures.find(({ type }) => type === "bed")!
    const { doing: _, ...up } = guestOf(dawn, LEAVER)!
    void _
    const bedAfter = (plan: "out" | "leave") => {
      const going = { ...up, checkOutAt: SATURDAY }
      const other = { ...up, id: "pat", plan, place: world.wayOut! }
      const next = step({ ...dawn, guests: [going, other] })
      expect(guestOf(next, LEAVER)!.plan).toBe("bringKey")
      return next.fixtures[bed.id].done
    }
    expect(bedAfter("out")).toBe(true)
    expect(bedAfter("leave")).toBe(false)
  })

  it("asks again, in short, if the player walks off, and is ignored", () => {
    const place = world.guestRooms[FREE].guestDestination
    const off = step(
      withPlayers(talking, { ann: { ...talking.players[0], place } }),
    )
    expect(off.payments).toEqual([])
    expect(guestOf(off, LEAVER)).toMatchObject({
      ...{ plan: "checkOut", answer: "none", ignored: true },
    })
    const back = step(withPlayers(off, { ann: { place: BY_GUEST } }))
    expect(back.players[0].talk?.line).toBe("checksOutAgain")
  })

  it("is saved with all of it", () => {
    for (const state of [atDesk, talking, step(talking)]) {
      const read = readSave(writeSave(state), { world })
      if (!read.ok) throw new Error("It can't be read")
      expect(read.state).toEqual(state)
    }
  })
})

const LATEST = DAY + checkOut.until
const patience = (guest: Guest) =>
  CONFIG.personalities[guest.personality].patience
/** With the time it takes them to go, once they are done */
const isGone = (guest: Guest) => (state: GameState) => !guestOf(state, guest)

describe("a guest whom nobody serves as they check out", () => {
  const far = withPlayers(atDesk, {
    ann: { place: world.guestRooms[FREE].guestDestination },
  })

  it("leaves the key and the money once their patience is gone, less happy", () => {
    const states = until(world, far, isGone(LEAVER))
    const left = states.find(
      (state) => guestOf(state, LEAVER)?.plan === "leave",
    )!
    expect(left.step - far.step).toBe(patienceOf(LEAVER, CONFIG))
    expect(left.keys[ROOM]).toBe("rack")
    const stars = CONFIG.stars.ready + CONFIG.stars.longWait
    expect(left.payments).toEqual([
      {
        ...{ ...PAID, stars, amount: amountFor(BILL, stars, CONFIG) },
        reasons: ["longWait"],
        paidAt: left.step,
      },
    ])
    expect(states.at(-1)!.payments).toEqual(left.payments)
    expect(guestOf(left, LEAVER)!.says?.line).toBe("leavesKey")
  })

  it("calls out to who passes by", () => {
    const passing = withPlayers(far, { ann: { place: IN_LOBBY } })
    const called = until(
      world,
      withLeaver(passing, {
        unanswered: patienceOf(LEAVER, CONFIG) - 1 - stepsIn(5, CONFIG),
      }),
      (state) => guestOf(state, LEAVER)?.says !== undefined,
    ).at(-1)!
    expect(guestOf(called, LEAVER)!.says?.line).toMatch(/^callsOut/)
  })

  it("is gone soon after check-out ends, also if they were told to wait", () => {
    const waiting = withLeaver(far, { answer: "told" })
    const all = until(world, waiting, isGone(LEAVER))
    const went = all.find((state) => guestOf(state, LEAVER)?.plan === "leave")!
    expect(minutesOf(went)).toBeGreaterThan(LATEST)
    expect(minutesOf(went)).toBeLessThanOrEqual(LATEST + patience(LEAVER) + 1)
    expect(went.payments).toHaveLength(1)
  })

  it("does so later with a sofa in the lobby", () => {
    const { percentLonger } = CONFIG.innShop.lobbySofa
    const start = { ...far, innOwns: ["lobbySofa"] as const }
    const later = until(
      world,
      start,
      (state) => guestOf(state, LEAVER)?.plan === "leave",
    ).at(-1)!
    const usual = patienceOf(LEAVER, CONFIG)
    const longer = (usual * (100 + percentLonger)) / 100
    expect(Math.abs(later.step - far.step - longer)).toBeLessThanOrEqual(2)
  })

  it("does so later by a good fire", () => {
    const untilLeft = (fed: number) => {
      const start = { ...far, fire: { fed, work: 0 } }
      const isOff = (state: GameState) =>
        guestOf(state, LEAVER)?.plan === "leave"
      return until(world, start, isOff).at(-1)!.step - far.step
    }
    const now = minutesOf(far)
    const longer = (100 + CONFIG.fire.percentLonger) / 100
    const usual = untilLeft(now - CONFIG.fire.lasts)
    expect(Math.abs(untilLeft(now) - usual * longer)).toBeLessThanOrEqual(2)
  })

  it("goes too if a player walks off as their patience is about to end", () => {
    const late = at(atDesk, LATEST + 1)
    const most = patienceOf(LEAVER, CONFIG)
    const near = withPlayers(withLeaver(late, { unanswered: most - 5 }), {
      ann: { place: BY_GUEST },
    })
    const heard = until(world, near, ({ players }) => !!players[0].talk).at(-1)!
    const off = { ...heard.players[0], place: world.playerStarts[0] }
    const left = step({ ...heard, players: [off] })
    expect(left.players[0].talk).toBeUndefined()
    const all = until(world, left, isGone(LEAVER))
    expect(all.at(-1)!.payments).toMatchObject([PAID])
  })
})

describe("a guest who was given another room", () => {
  it("pays only for the one they have, once they check out", () => {
    const [FIRST, SECOND] = ["room-1", "room-3"]
    const { fixtures } = night
    const [bed] = world.rooms[FIRST].fixtures
    const guest: Guest = {
      ...createGame(world, { seed: 1, players: ["ann"] }).guests[0],
      ...{ plan: "complain", room: FIRST, wrong: "bed", waited: 0 },
      wet: false,
    }
    const start: GameState = {
      ...at(night, 12 * HOUR),
      players: [{ id: "ann", place: BY_GUEST }],
      guests: [guest],
      fixtures: { ...fixtures, [bed.id]: { done: false, work: 0 } },
      keys: {
        ...Object.fromEntries(
          Object.keys(night.keys).map((room) => [room, "rack" as const]),
        ),
        [FIRST]: { kind: "guest", id: guest.id },
        [SECOND]: { kind: "player", id: "ann" },
      },
    }
    expect(stateOf(start, world)).toBe(start)
    const given = step(start, { ann: { ...NO_INPUT, interactPressed: true } })
    const settled = until(
      world,
      given,
      (state) => guestOf(state, guest)!.doing !== undefined,
    ).at(-1)!
    expect(guestOf(settled, guest)).toMatchObject({ room: SECOND, moved: true })
    const asleep = step(at(settled, DAY + 5))
    const end = until(world, at(asleep, SATURDAY), isGone(guest), {
      inputs: serve,
    }).at(-1)!
    expect(end.payments).toMatchObject([
      { guest: guest.id, room: SECOND, fullPrice: roomPrices[SECOND] },
    ])
  })
})

/** Whoever can answer does, with the first answer. */
const serve = (state: GameState): Inputs =>
  Object.fromEntries(
    state.players.flatMap(({ id }) => {
      const choice = toldTo(world, state, id)?.choices[0]
      return choice ? [[id, pick(choice)]] : []
    }),
  )
/** What the nights of all who go cost. */
const BILLS = goers
  .map(
    ({ cameOn, checksOut, room }) => (checksOut - cameOn) * roomPrices[room!],
  )
  .toSorted()
const areGone = ({ guests }: GameState) => guests.length === stayers.length

describe("a whole Saturday morning", () => {
  const expectDone = (states: readonly GameState[]) => {
    const end = states.at(-1)!
    const prices = end.payments.map(({ fullPrice }) => fullPrice)
    expect(prices.toSorted()).toEqual(BILLS)
    expect(new Set(end.payments.map(({ guest }) => guest)).size).toBe(4)
    expect(end.guests.map(({ id }) => id)).toEqual(stayers.map(({ id }) => id))
    for (const [room, holder] of Object.entries(end.keys)) {
      const isTheirs = stayers.some((guest) => guest.room === room)
      expect(holder !== "rack" && holder.kind === "guest").toBe(isTheirs)
    }
    // But for one that somebody who stays goes through just then
    const passed = end.guests.flatMap(({ through }) => through ?? [])
    const isPassed = (id: string) =>
      passed.some(({ from, to }) =>
        world.rooms[from].doors.some(
          (door) => door.id === id && door.to.room === to,
        ),
      )
    for (const [id, isOpen] of Object.entries(end.doors))
      expect(isOpen && !isPassed(id)).toBe(false)
    for (const state of states.filter((_, i) => i % 50 === 0)) {
      expect(stateOf(state, world)).toBe(state)
      const talked = state.players.flatMap(({ talk }) => talk?.guest ?? [])
      expect(new Set(talked).size).toBe(talked.length)
    }
  }

  it.each([1, 2, 3])(
    "ends with everyone gone, served by one: seed %i",
    (seed) => {
      const start = at(fridayNight(world, { seed }), SATURDAY)
      const states = until(
        world,
        withPlayers(start, { ann: { place: BY_GUEST } }),
        areGone,
        { inputs: serve },
      )
      expectDone(states)
      for (const { stars } of states.at(-1)!.payments)
        expect(stars).toBe(CONFIG.stars.ready)
    },
  )

  it("ends so too with one at the desk and one who strips a bed", () => {
    const bed = world.rooms[ROOM].fixtures.find(({ type }) => type === "bed")!
    const place = {
      x: bed.x - CONFIG.playerHalfSize - 1,
      y: bed.y + CONFIG.unitsPerTile,
    }
    const start = withPlayers(dawn, {
      ann: { place: BY_GUEST },
      bob: { place },
    })
    const inputs = (state: GameState): Inputs => ({
      ...serve(state),
      bob: {
        ...NO_INPUT,
        interactPressed: state.fixtures[bed.id].linen === "used",
      },
    })
    const states = until(world, start, areGone, { inputs })
    expectDone(states)
    const { fixtures, linen } = states.at(-1)!
    expect(fixtures[bed.id].linen).toBe("none")
    expect(Object.values(linen)).toEqual([
      { kind: "carried", by: "bob", is: "used" },
    ])
  })

  it.each([[["ann"]], [["ann", "bob"]]])(
    "ends so too with nobody at the desk, for %j",
    (players) => {
      const start = at(fridayNight(world, { players }), SATURDAY)
      const states = until(world, start, areGone)
      expectDone(states)
      expect(Object.values(states.at(-1)!.keys)).not.toContainEqual(
        expect.objectContaining({ kind: "player" }),
      )
    },
  )

  it("goes on the same from a save in the middle", () => {
    const start = withPlayers(dawn, { ann: { place: BY_GUEST } })
    const states = until(world, start, areGone, { inputs: serve })
    const middles = states.filter((_, i) => i % 700 === 350)
    expect(middles.length).toBeGreaterThan(2)
    for (const middle of middles) {
      const read = readSave(writeSave(middle), { world })
      if (!read.ok) throw new Error("It can't be read")
      const again = until(world, read.state, areGone, { inputs: serve })
      expect(again.at(-1)).toEqual(states.at(-1))
    }
  })
})

describe("the first morning", () => {
  /** The whole inn as a game starts, but well kept, with everybody in the lobby or up in Room 5. */
  const newGame = (seed: number, players: readonly string[], place: Place) => {
    const game = createGame(world, { seed, players })
    return withPlayers(
      { ...game, ...dusted(world) },
      Object.fromEntries(players.map((id) => [id, { place }])),
    )
  }
  const goingToday = ({ guests }: GameState) =>
    guests.filter(({ checksOut }) => checksOut === 0)
  const untilGone = (start: GameState, isServed: boolean) =>
    until(world, start, (state) => goingToday(state).length === 0, {
      inputs: isServed ? serve : () => ({}),
      latest: 13 * HOUR,
    })
  const upstairs = world.guestRooms[FREE].guestDestination

  it.each([
    { players: ["ann"], isServed: true },
    { players: ["ann", "bob"], isServed: true },
    { players: ["ann"], isServed: false },
    { players: ["ann", "bob"], isServed: false },
  ])(
    "has two pay for their nights and leave, with $players served: $isServed",
    ({ players, isServed }) => {
      for (let seed = 1; seed <= 4; seed += 1) {
        const place = isServed ? BY_GUEST : upstairs
        const start = newGame(seed, players, place)
        const goers = goingToday(start)
        const end = untilGone(start, isServed).at(-1)!
        const theirs = end.payments.map(({ guest, fullPrice }) => [
          guest,
          fullPrice,
        ])
        expect(theirs.toSorted()).toEqual(
          goers.map(({ id, cameOn, room }) => [
            id,
            -cameOn * roomPrices[room!],
          ]),
        )
        const { ready, longWait } = CONFIG.stars
        for (const { stars, amount, fullPrice } of end.payments) {
          expect(stars).toBe(isServed ? ready : ready + longWait)
          if (isServed) expect(amount).toBe(fullPrice)
          else expect(amount).toBeLessThan(fullPrice)
        }
        for (const { room } of goers) {
          expect(wrongIn(world, end, room!)).toBe("bed")
          expect(end.keys[room!]).not.toMatchObject({ kind: "guest" })
        }
        expect(stateOf(end, world)).toBe(end)
      }
    },
  )

  it("has them check out beside a walk-in who still waits there, whom players see to as ever", () => {
    const told = newGame(1, ["ann"], BY_GUEST)
    const guests = told.guests.map((guest): Guest =>
      guest.wasHere ? guest : { ...guest, answer: "told" },
    )
    const states = untilGone({ ...told, guests }, true)
    const [walkIn] = guests
    const both = states.find(({ guests }) =>
      guests.some(({ plan }) => plan === "checkOut"),
    )!
    const waiting = both.guests.filter(
      ({ plan }) => plan === "checkOut" || plan === "wait",
    )
    expect(waiting).toHaveLength(2)
    expect(waiting[0].place).not.toEqual(waiting[1].place)
    const end = states.at(-1)!
    expect(end.payments).toHaveLength(2)
    expect(guestOf(end, walkIn)?.plan).toBe("wait")
    // They can still have the last room.
    const keys = {
      ...Object.fromEntries(
        Object.entries(end.keys).map(([room, holder]) => [
          room,
          holder !== "rack" && holder.kind === "player" ? "rack" : holder,
        ]),
      ),
      [FREE]: { kind: "player", id: "ann" },
    } as const
    expect(keyToGive({ ...end, keys }, "ann", walkIn.id)).toBe(FREE)
  })
})

describe("a Saturday morning on which more goes on", () => {
  /** The three who were there before the walk-in. */
  const others = goers.filter(({ wasHere }) => wasHere)
  const areOthersGone = (state: GameState) =>
    others.every((other) => !guestOf(state, other))
  const with2 = (state: GameState) =>
    withPlayers(state, {
      ann: { place: BY_GUEST },
      bob: { place: { ...BY_GUEST, y: BY_GUEST.y + 2000 } },
    })

  it("has a guest go down all the same while there is a mouse in their room", () => {
    const [room] = Object.keys(world.guestRooms).filter(
      (each) => world.guestRooms[each].mouse,
    )
    const { guestDestination: place, hallwayEntrance: hallway } =
      world.guestRooms[room]
    const guests = dawn.guests.map((guest): Guest =>
      guest.room === room
        ? fitting({
            ...guest,
            place: hallway,
            doing: "trembles",
            mouseSteps: 1,
          })
        : guest,
    )
    const mice = { [room]: { place, random: 1, sits: 1 } }
    const start = { ...dawn, guests, mice }
    expect(stateOf(start, world)).toBe(start)
    const states = until(world, start, areGone)
    const end = states.at(-1)!
    expect(end.payments).toHaveLength(4)
    expect(isLoose(end.mice[room])).toBe(true)
  })

  it("has one complain and others check out, each heard by one player", () => {
    const guests = dawn.guests.map((guest): Guest => {
      if (guest.wasHere) return guest
      const { doing: __, ...rest } = guest
      void __
      const back = { plan: "complain", wrong: "bed", place: world.desk }
      return { ...rest, ...back } as Guest
    })
    const unmade = { done: false, work: 0 }
    const [bed] = world.rooms[FREE].fixtures
    const fixtures = { ...dawn.fixtures, [bed.id]: unmade }
    // Nobody is there until the first of the others stands at the desk too.
    const both = until(world, { ...dawn, guests, fixtures }, (state) =>
      others.some((other) => guestOf(state, other)!.plan === "checkOut"),
    ).at(-1)!
    const start = with2(both)
    const states = until(world, start, areOthersGone, { inputs: serve })
    const end = states.at(-1)!
    // Nor does who complains pay, whether or not they have had enough by then.
    expect(end.payments.map(({ guest }) => guest).toSorted()).toEqual(
      others.map(({ id }) => id).toSorted(),
    )
    const talksOf = ({ players }: GameState) =>
      players.flatMap(({ talk }) => (talk ? [talk.guest] : []))
    expect(states.some((state) => new Set(talksOf(state)).size === 2)).toBe(
      true,
    )
    for (const state of states)
      expect(new Set(talksOf(state)).size).toBe(talksOf(state).length)
  })

  it("has all of them stand side by side if they come down at once", () => {
    const awake = until(world, dawn, ({ guests }) =>
      goers.every(
        (goer) =>
          guests.find(({ id }) => id === goer.id)!.checkOutAt !== undefined,
      ),
    ).at(-1)!
    const checkOutAt = DAY + checkOut.from
    const guests = awake.guests.map((guest) =>
      guest.checkOutAt === undefined ? guest : { ...guest, checkOutAt },
    )
    const states = until(world, { ...awake, guests }, areGone)
    const waiting = (state: GameState) =>
      state.guests.filter(({ plan }) => plan === "checkOut")
    const full = states.find((state) => waiting(state).length === 4)!
    const places = waiting(full).map(({ place }) => JSON.stringify(place))
    expect(new Set(places).size).toBe(4)
    for (const guest of waiting(full))
      expect(counterOf(world, guest)).not.toBeNull()
    expect(states.at(-1)!.payments).toHaveLength(4)
  })
})

describe("a guest who gets their room late", () => {
  /** The walk-in, right before they see that their room is ready. */
  const inspecting = (minutes: number): GameState => {
    const start = at(night, minutes)
    const guests = start.guests.map((guest): Guest => {
      if (guest.wasHere) return guest
      const { doing: _, abed: __, ...rest } = guest
      void [_, __]
      const place = world.guestRooms[FREE].guestDestination
      return { ...rest, plan: "inspect", place }
    })
    return { ...start, guests }
  }
  const walkIn = ({ guests }: GameState) =>
    guests.find(({ wasHere }) => !wasHere)!

  it("still stays for a night, from the day they settle in", () => {
    const today = walkIn(step(inspecting(20 * HOUR)))
    expect(today).toMatchObject({ plan: "stay", cameOn: 0, checksOut: 1 })
    const later = walkIn(step(inspecting(DAY + 14 * HOUR)))
    expect(later).toMatchObject({ plan: "stay", cameOn: 1, checksOut: 2 })
  })

  it("goes the next morning, and not at once", () => {
    const start = inspecting(DAY + 9 * HOUR)
    const states = until(
      world,
      start,
      (state) => walkIn(state).plan === "bringKey",
      { latest: 3 * DAY },
    )
    const went = minutesOf(states.at(-1)!) - 2 * DAY
    expect(went).toBeGreaterThanOrEqual(checkOut.from)
    expect(went).toBeLessThan(checkOut.until)
  })
})
