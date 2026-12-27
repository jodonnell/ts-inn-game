import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep, isRising, isUpset } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { isFullyClean, wrongIn } from "@/src/sim/faults"
import { NO_INPUT } from "@/src/shared/sim/input"
import { isToMakeUp } from "@/src/sim/makingUp"
import { isRemark } from "@/src/sim/passingBy"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { minutesToWalk } from "@/src/sim/ways"
import { roomAt, type World } from "@/src/sim/world"
import { EAGER, guestIn, morning, NEVER, ROOM, untilSo } from "./downstairs"
import { at, DAY, HOUR, minutesOf, stayingFriday } from "./saturday"
import { asleepSince } from "./tired"
import { dusted } from "../dusted"
import { busyMorning } from "./busyMorning"

/*
 * Guests who are here for work and do it from the lobby: see sitting.ts.
 */

const { hours, breaks, atOnce } = CONFIG.worksHere

/** Early on Friday, with nobody but who is here for work, and works here. */
const beforeWork = (seed: number, change: Partial<Guest> = {}): GameState => {
  const game = busyMorning(world, { seed, players: ["ann", "bob"] })
  const guests = game.guests
    .filter(({ purpose, wasHere }) => purpose === "work" && wasHere)
    .map((guest) => ({
      ...{ ...stayingFriday(guest), worksHere: true as const, checksOut: 9 },
      ...change,
    }))
  const mice = { "room-3": "gone" } as const
  return { ...game, guests, mice, mud: [], ...dusted(world) }
}
const SEEDS = Array.from({ length: 12 }, (_, seed) => seed)

describe("who works from the inn", () => {
  it("is up in time on a workday, and has it all planned", () => {
    for (const seed of SEEDS) {
      const start = at(beforeWork(seed), 6 * HOUR)
      const states = untilSo(
        start,
        ({ guests: [{ shift }] }) => shift !== undefined,
        NEVER,
      )
      const [{ shift, outing, decided, abed, room }] = states.at(-1)!.guests
      expect([outing, decided, abed]).toEqual([undefined, 0, undefined])
      expect(shift!.from).toBeGreaterThan(minutesOf(states.at(-1)!))
      const { guestDestination } = world.guestRooms[room!]
      const takes = minutesToWalk(world, guestDestination, world.desk, CONFIG)
      expect(shift!.from + takes).toBeGreaterThanOrEqual(hours.leaves.from)
      expect(shift!.from + takes).toBeLessThan(hours.leaves.to)
      expect(shift!.until).toBeGreaterThanOrEqual(hours.until!.from)
      expect(shift!.until).toBeLessThan(hours.until!.to)
    }
  })

  it("does as who only rests at the weekend", () => {
    const saturday = at(
      beforeWork(1, asleepSince(DAY)),
      DAY + hours.leaves.from,
    )
    const states = untilSo(
      saturday,
      ({ guests: [{ decided }] }) => decided === 1,
      NEVER,
    )
    expect(states.at(-1)!.guests[0].shift).toBeUndefined()
  })

  it("sleeps through their alarm if they have only just gone to bed", () => {
    const { from } = hours.leaves
    const tired = asleepSince(from - 90)
    const slept = at(beforeWork(1, tired), from - 60)
    const states = untilSo(slept, (state) => minutesOf(state) > from + 30)
    const [guest] = states.at(-1)!.guests
    expect(isAsleep(guest)).toBe(true)
    expect([guest.shift, guest.decided]).toEqual([undefined, 0])
  })
})

/** A morning on which guests are about to go down to work until 5 PM. */
const workday = ({
  from = 9 * HOUR,
  until = 17 * HOUR,
  change = {},
  ...others
}: Parameters<typeof morning>[0] & {
  from?: number
  until?: number
} = {}): GameState =>
  morning({
    ...{ minutes: 9 * HOUR, ...others },
    change: {
      ...{ purpose: "work", worksHere: true, leavesMess: true },
      ...{ shift: { from, until }, ...change },
    },
  })
/** How they spend a day: each plan, and from when on. */
const planned = (states: readonly GameState[], room = ROOM) =>
  states.flatMap((state, i) => {
    const { plan } = guestIn(state, room)
    const isNew = i === 0 || plan !== guestIn(states[i - 1], room).plan
    return isNew ? [{ plan, from: minutesOf(state) }] : []
  })
const isOver = ({ guests }: GameState) => guests.every(({ shift }) => !shift)
const dayFrom = (start: GameState, config = NEVER, inn: World = world) =>
  untilSo(start, isOver, config, ...([12 * HOUR, inn] as const))
/** All that nobody but them has made of the inn. */
const checkAll = (states: readonly GameState[]) => {
  for (const state of states) expect(stateOf(state, world)).toBe(state)
}

describe("a day of work in the lobby", () => {
  const start = workday()
  const states = dayFrom(start)
  const plans = planned(states)

  it("is spent down there but for one break or two, in their room", () => {
    const names = plans.map(({ plan }) => plan)
    const breaks = names.filter((plan) => plan === "goUp").length - 1
    expect(breaks).toBeGreaterThanOrEqual(1)
    const trip = ["goSit", "sit", "goUp", "stay"]
    expect(names).toEqual([
      "stay",
      ...Array.from({ length: breaks + 1 }, () => trip).flat(),
    ])
    const shift = guestIn(start).shift!
    expect(plans[1].from - shift.from).toBeLessThan(5)
    expect(plans.at(-2)!.from - shift.until).toBeGreaterThanOrEqual(0)
    expect(plans.at(-2)!.from - shift.until).toBeLessThan(2)
  })

  it("has breaks of 20 to 40 minutes", () => {
    const [from, to] = [breaks.from, breaks.to - 1]
    plans.forEach(({ plan, from: began }, i) => {
      if (plan !== "stay" || i === 0 || i === plans.length - 1) return
      const lasted = plans[i + 1].from - began
      // And the way from the door to their bed, and out of it
      expect(lasted).toBeGreaterThanOrEqual(from)
      expect(lasted).toBeLessThanOrEqual(to + 10)
    })
  })

  it("is spent at no chess table, as that has no room for a laptop", () => {
    for (const seed of SEEDS) {
      const [, , sits] = [
        ...untilSo(
          workday({ seed }),
          (state) => guestIn(state).plan === "sit",
          NEVER,
        ).slice(-3),
      ]
      const { seat } = guestIn(sits)
      const { kind } = world.seats.find(({ id }) => id === seat)!
      expect(kind).not.toBe("games")
    }
  })

  it("can be saved and sent to a friend at any moment", () => {
    checkAll(states)
    for (const { from } of plans) {
      const i = states.findIndex((state) => minutesOf(state) >= from)
      for (const state of [states[i], states[Math.min(i + 9, states.length)]]) {
        if (!state) continue
        const read = readSave(writeSave(state))
        expect(read).toEqual({ ok: true, state })
        if (read.ok)
          expect(tick(world, read.state, {}, NEVER)).toEqual(
            tick(world, state, {}, NEVER),
          )
      }
    }
  })
})

/** The same days in a quarter of the steps, in which guests do as much: many take long. */
const QUICK: Config = {
  ...NEVER,
  stepsPerDay: NEVER.stepsPerDay / 4,
  guestSpeed: NEVER.guestSpeed * 4,
  riseSteps: NEVER.riseSteps / 4,
}
const quickly = (start: GameState): GameState => {
  const played = Math.round((start.step - start.playFrom!) / 4)
  return { ...start, step: start.playFrom! + played }
}

it("takes one break or two on any day of theirs, from any room", () => {
  const count = { 1: 0, 2: 0 } as Record<number, number>
  const { leaves, until } = hours
  const [early, late] = [leaves.from, leaves.to - 1]
  for (const room of ["room-1", "room-4"])
    for (const [from, to] of [
      [late, until!.from],
      [early, until!.to - 1],
    ])
      for (const seed of SEEDS) {
        const { guestDestination } = world.guestRooms[room]
        const takes = minutesToWalk(world, guestDestination, world.desk, CONFIG)
        const minutes = from - takes
        const start = workday({
          ...{ rooms: [room], seed, minutes, from: minutes, until: to },
        })
        const plans = planned(dayFrom(quickly(start), QUICK), room)
        const breaks = plans.filter(({ plan }) => plan === "goUp").length - 1
        count[breaks] = (count[breaks] ?? 0) + 1
      }
  expect(Object.keys(count)).toEqual(["1", "2"])
  expect(count[1]).toBeGreaterThan(0)
  expect(count[2]).toBeGreaterThan(0)
})

it("goes on with what they do in their room until it is time", () => {
  const start = workday({ from: 11 * HOUR })
  const states = untilSo(
    start,
    (state) => guestIn(state).plan === "goSit",
    EAGER,
  )
  expect(states.some((state) => guestIn(state).doing === "working")).toBe(true)
  const late = minutesOf(states.at(-1)!) - 11 * HOUR
  expect(late).toBeGreaterThanOrEqual(0)
  expect(late).toBeLessThan(10)
})

describe("seats for others", () => {
  const ROOMS = ["room-1", "room-2", "room-3", "room-4"]
  const down = ({ guests }: GameState) =>
    guests.filter(({ seat }) => seat !== undefined).length

  it("are left by those who work: no more than two are down at once", () => {
    const states = dayFrom(workday({ rooms: ROOMS }))
    checkAll(states.filter((_, i) => i % 20 === 0))
    expect(Math.max(...states.map(down))).toBe(atOnce)
    // The others work at their desks.
    const [there] = states.filter((state) => down(state) === atOnce).slice(400)
    const upstairs = there.guests.filter(({ seat }) => !seat)
    expect(upstairs).toHaveLength(ROOMS.length - atOnce)
    expect(upstairs.some(({ doing }) => doing === "working")).toBe(true)
  })

  it("aren't kept during a break: who finds none free works at the desk", () => {
    const start = workday()
    const upAgain = untilSo(
      start,
      (state) => guestIn(state).plan === "goUp" && !guestIn(state).seat,
      NEVER,
    ).at(-1)!
    // Nothing but chairs at the chess table
    const seats = world.seats.filter(({ kind }) => kind === "games")
    const states = dayFrom(upAgain, NEVER, { ...world, seats })
    expect(planned(states).map(({ plan }) => plan)).toEqual(["goUp", "stay"])
    expect(states.some((state) => guestIn(state).doing === "working")).toBe(
      true,
    )
  })
})

it("waits until a mouse has come and gone, or a towel has come", () => {
  const room = "room-3"
  const game = workday({ rooms: [room] })
  const noon = (state: GameState) => minutesOf(state) >= 12 * HOUR
  const states = untilSo({ ...game, mice: { [room]: "notYet" } }, noon, EAGER)
  expect(planned(states, room)).toHaveLength(1)
  const gone = { ...states.at(-1)!, mice: { [room]: "gone" } as const }
  const later = untilSo(
    gone,
    (state) => guestIn(state, room).plan === "sit",
    NEVER,
  )
  expect(minutesOf(later.at(-1)!)).toBeLessThan(17 * HOUR)
  const wants = { what: "towel", since: game.step } as const
  const waits = workday({ change: { calledAt: 0, wants, lateWish: true } })
  expect(planned(untilSo(waits, noon, EAGER))).toHaveLength(1)
})

describe("the room of who works in the lobby", () => {
  const start = workday()
  const states = dayFrom(start)
  const isDown = (state: GameState) => guestIn(state).plan === "sit"
  const first = states.findIndex(isDown)
  const pause = states.findIndex(
    (state, i) => i > first && guestIn(state).plan === "stay",
  )
  const feels = (state: GameState) => happinessOf(guestIn(state))
  /** The same with their room put right. */
  const madeUp = (state: GameState): GameState => ({
    ...state,
    fixtures: start.fixtures,
    litter: Object.fromEntries(
      Object.keys(state.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    bins: { ...state.bins, [ROOM]: 0 },
  })

  it("is left to be made up as they first go down, once their door is shut", () => {
    expect(wrongIn(world, start, ROOM)).toBeNull()
    const left = states.findIndex(
      (state) => wrongIn(world, state, ROOM) !== null,
    )
    expect(guestIn(states[left]).plan).toBe("goSit")
    expect(roomAt(world, guestIn(states[left]).place)).toBe("hallway")
    expect(Object.values(states[left].doors)).not.toContain(true)
    for (const [i, state] of states.entries())
      if (i < left || guestIn(state).plan === "stay")
        expect(isToMakeUp(world, state, ROOM)).toBe(false)
      else if (guestIn(state).plan === "sit")
        expect(isToMakeUp(world, state, ROOM)).toBe(true)
  })

  it("is as they left it during a break, of which they say nothing", () => {
    const { litter, fixtures } = states[first]
    expect(states[pause].litter).toEqual(litter)
    expect(states[pause].fixtures).toEqual(fixtures)
    expect(feels(states[pause])).toBe(feels(start))
    expect(guestIn(states[pause]).says).toBeUndefined()
    // And as it was made up meanwhile, if it was: it stays so as they go again.
    const tidy = dayFrom(madeUp(states[first]))
    const again = tidy.filter(isDown)
    expect(again.some((state) => !isFullyClean(world, state, ROOM))).toBe(false)
    const back = tidy.find((state) => guestIn(state).plan === "stay")!
    expect(guestIn(back).shift).toBeDefined()
    expect(guestIn(back).madeUp).toBeUndefined()
  })

  it("pleases them if it is made up as they come up for good, or bothers them", () => {
    const last = states.at(-1)!
    expect(guestIn(last)).toMatchObject({ plan: "stay", notMadeUp: true })
    expect(feels(last) - feels(start)).toBe(CONFIG.stars.notMadeUp)
    const pleased = dayFrom(madeUp(states[first])).at(-1)!
    expect(guestIn(pleased)).toMatchObject({ plan: "stay", madeUp: true })
    expect(feels(pleased) - feels(start)).toBe(CONFIG.stars.madeUp)
  })

  it("waits to be left so while somebody is in it", () => {
    const inside = world.guestRooms[ROOM].interiorEntrance
    const seen = workday({ players: { ann: inside, bob: world.desk } })
    const down = untilSo(seen, isDown, NEVER).at(-1)!
    expect(wrongIn(world, down, ROOM)).toBeNull()
    expect(isToMakeUp(world, down, ROOM)).toBe(false)
    const alone = {
      ...down,
      players: down.players.map((player) => ({ ...player, place: world.desk })),
    }
    const after = tick(world, alone, {}, NEVER)
    expect(wrongIn(world, after, ROOM)).not.toBeNull()
    expect(isToMakeUp(world, after, ROOM)).toBe(true)
    // If they never go, there is nothing to find.
    const end = dayFrom(down).at(-1)!
    checkAll([down, after, end])
    expect(feels(end)).toBe(feels(seen))
  })

  it("isn't looked at by who couldn't go down at all", () => {
    const wants = { what: "towel", since: start.step } as const
    const held = dayFrom(
      workday({ change: { calledAt: 0, wants, lateWish: true } }),
    )
    checkAll(held.filter((_, i) => i % 50 === 0))
    const { madeUp: isPleased, notMadeUp, leavesMess } = guestIn(held.at(-1)!)
    expect([isPleased, notMadeUp, leavesMess]).toEqual([
      ...[undefined, undefined, undefined],
    ])
  })
})

it("doesn't call the desk on a day of work, also from their room", () => {
  for (const shift of [undefined, { from: 9 * HOUR, until: 17 * HOUR }]) {
    const game = workday({
      minutes: 12 * HOUR,
      change: {
        ...{ shift, busyUntil: 12 * HOUR + 30 },
        ...(!shift && { leavesMess: undefined }),
      },
    })
    const phone = { ...game.phone, day: 0, calls: [{ at: 12 * HOUR }] }
    const states = untilSo(
      { ...game, phone },
      (state) => minutesOf(state) > 12 * HOUR + 20,
      NEVER,
    )
    expect(states.some((state) => state.phone.rings !== undefined)).toBe(!shift)
  }
})

it("says nothing in passing on the way down to work, but may on the way up", () => {
  const { "lobby-door": inHall } = world.rooms.hallway.markers
  const states = dayFrom(workday({ players: { ann: inHall, bob: inHall } }))
  const talks = states.flatMap((state) => {
    const { says, plan } = guestIn(state)
    return says && isRemark(says.line) ? [plan] : []
  })
  expect(new Set(talks)).toEqual(new Set(["goUp"]))
})

describe("a player who walks in on who is to go down to work", () => {
  const { hallwayEntrance, interiorEntrance } = world.guestRooms[ROOM]
  const door = world.rooms[ROOM].doors.find(({ to }) => to.room === "hallway")!
  const inwards = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
  const states = dayFrom(workday())
  /** Ann goes in as the game is so, and stays for so many minutes. */
  const walkedInOn = (state: GameState, stays: number) => {
    const open = {
      ...state,
      doors: { ...state.doors, [door.id]: true },
      players: state.players.map((player, i) =>
        i === 0 ? { ...player, place: hallwayEntrance } : player,
      ),
    }
    const all: GameState[] = [open]
    // On past the doorway, or they couldn't shut the door
    const goes = CONFIG.stepsPerSecond
    const leaves = goes + stepsIn(stays, CONFIG)
    while (all.length < 12000 && !isOver(all.at(-1)!)) {
      const last = all.at(-1)!
      const gone = all.length - 1
      const isLeaving = gone >= leaves
      const moveY = isLeaving ? (-inwards as -1 | 1) : inwards
      const isMoving = gone < goes || (isLeaving && gone < leaves + goes)
      const ann = { ...NO_INPUT, ...(isMoving && { moveY }) }
      all.push(tick(world, last, { ann }, NEVER))
    }
    return all
  }
  /** One moment of each thing they do in their room, on the way out and back. */
  const moments = (() => {
    const kindOf = (state: GameState) => {
      const { plan, doing, seat, through } = guestIn(state)
      const does = isRising(doing) ? `up from ${doing.from}` : doing
      return JSON.stringify([plan, does, seat && 1, through?.from])
    }
    const found = new Map<string, GameState[]>()
    for (const state of states)
      if (roomAt(world, guestIn(state).place) === ROOM)
        found.set(kindOf(state), [...(found.get(kindOf(state)) ?? []), state])
    return [...found].map(
      ([kind, all]) => [kind, all[all.length >> 1]] as const,
    )
  })()

  it.each(moments)(
    "at any moment breaks nothing, and they work later: %s",
    (_, state) => {
      for (const stays of [5, 90]) {
        const all = walkedInOn(state, stays)
        checkAll(all)
        const end = guestIn(all.at(-1)!)
        expect([end.shift, end.seat, end.plan]).toEqual([
          ...[undefined, undefined, "stay"],
        ])
        if (minutesOf(state) < 12 * HOUR)
          expect(all.some((each) => guestIn(each).plan === "sit")).toBe(true)
      }
    },
  )

  it("startles them only in their room", () => {
    expect(moments.length).toBeGreaterThan(5)
    // As if they had been back for long: who has only just come up during a break expects
    // somebody, as the card on their door has asked for the room to be made up.
    const forLong = (state: GameState): GameState => ({
      ...state,
      guests: state.guests.map(({ expects: _, ...guest }) => {
        void _
        return guest
      }),
    })
    const upset = moments.map(([, state]) =>
      walkedInOn(forLong(state), 5).some((each) =>
        isUpset(guestIn(each).doing),
      ),
    )
    expect(upset).toContain(true)
    const away = states.find((state) => guestIn(state).plan === "sit")!
    const all = walkedInOn(away, 5)
    expect(all.some((each) => isUpset(guestIn(each).doing))).toBe(false)
  })
})
