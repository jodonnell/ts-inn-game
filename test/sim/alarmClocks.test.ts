import { describe, expect, it } from "vitest"
import { clockSpots, isRinging } from "@/src/sim/alarmClocks"
import { stepAlarms } from "@/src/sim/alarms"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { wokenBy } from "@/src/sim/singing"
import { tick } from "@/src/sim/tick"
import {
  distance,
  isOverlapping,
  middleOf,
  roomAt,
  type Rect,
} from "@/src/sim/world"
import {
  ALL_REPAIRED,
  at,
  DAY,
  fridayNight,
  minutesOf,
  NOBODY_COMES,
  PILE_UP_OVER,
  until,
} from "./saturday"
import { PRESS, withGuest } from "./states"

const { alarms } = CONFIG.troubles
const HOME = "room-3"
const HALLWAY = roomAt(world, world.guestRooms[HOME].hallwayEntrance)
const spots = clockSpots(world, HOME, CONFIG)
const LEFT = spots.length - 1

/** Sunday, on which all stay for longer, and the guest of a room is Kevin, who is up in it. */
const TODAY = 2
const midnight = TODAY * DAY
const friday = fridayNight(world)
const night: GameState = {
  ...{ ...friday, ...NOBODY_COMES, ...ALL_REPAIRED },
  ...PILE_UP_OVER,
  troubles: { random: 1, day: TODAY, due: [], seen: [] },
  guests: friday.guests.map(({ alarm: _, ...guest }) => {
    void _
    return { ...guest, checksOut: TODAY + 2 }
  }),
}
const kevin = night.guests.find(({ room }) => room === HOME)!
const isHim = ({ id }: Guest) => id === kevin.id
const settled = (minutes: number): GameState =>
  withGuest(at(night, minutes), kevin.id, {
    ...{ named: "kevin", doing: "reading", purpose: "rest" },
    tired: { ...kevin.tired, level: 0, isFalling: false, at: minutes },
    ...{ cameOn: 1, checksOut: TODAY + 1, busyUntil: minutes + 600 },
  })
const evening = () => {
  const state = settled(midnight + alarms.hours[0].from - 30)
  const { abed: _, ...guest } = state.guests.find(isHim)!
  void _
  return {
    ...state,
    guests: state.guests.map((each) => (isHim(each) ? guest : each)),
  }
}

/** Whether something stands on the floor of a room, with nothing else in its place. */
const isClear = (spot: Rect) => {
  const room = world.rooms[roomAt(world, middleOf(spot))]
  const taken = [...room.walls, ...room.furniture, ...room.fixtures]
  return ![...taken, ...room.doors].some((each) => isOverlapping(each, spot))
}

describe("where the clocks stand", () => {
  it("is in his room, along the hallway, and one where nobody looks", () => {
    expect(spots).toHaveLength(alarms.hours.length)
    const rooms = spots.map((spot) => roomAt(world, middleOf(spot)))
    expect(rooms.filter((room) => room === HOME)).toHaveLength(alarms.inRoom)
    expect(rooms[LEFT]).toBe(roomAt(world, world.desk))
    expect(rooms.filter((room) => room === HALLWAY)).toHaveLength(
      spots.length - alarms.inRoom - 1,
    )
  })

  it.each(Object.keys(world.guestRooms))(
    "is on the floor, clear of all else, with him in %s",
    (home) => {
      const all = clockSpots(world, home, CONFIG)
      all.forEach((spot, i) => {
        expect(isClear(spot)).toBe(true)
        for (const other of all.slice(i + 1))
          expect(isOverlapping(spot, other)).toBe(false)
      })
    },
  )

  it.each(Object.keys(world.guestRooms))(
    "leaves the places of the good things free, with him in %s",
    (home) => {
      const { width, height } = CONFIG.goodSize
      const goods = world.goods!.map(({ x, y }) => ({
        ...{ x: x - width / 2, y: y - height / 2 },
        ...{ width, height },
      }))
      expect(goods.length).toBeGreaterThan(0)
      for (const spot of clockSpots(world, home, CONFIG))
        for (const good of goods) expect(isOverlapping(spot, good)).toBe(false)
    },
  )
})

describe("the clocks of Kevin Strand", () => {
  const before = evening()
  const set = tick(world, before, {})

  it("are set as he has settled in, each to an hour of its own", () => {
    expect(before.clocks).toBeNull()
    const { by, room, all } = set.clocks!
    expect([by, room]).toEqual([kevin.id, HOME])
    const times = all.map((clock) => clock.at).toSorted((a, b) => a - b)
    alarms.hours.forEach(({ from, to }, i) => {
      expect(times[i]).toBeGreaterThanOrEqual(midnight + from)
      expect(times[i]).toBeLessThan(midnight + to)
    })
    expect(all[LEFT].at).toBe(times.at(-1))
    expect(all.some(isRinging)).toBe(false)
    expect(stateOf(set, world)).toBe(set)
  })

  it("leave out the hours that are over once he settles in later", () => {
    const { all } = tick(
      world,
      { ...evening(), step: evening().step + stepsIn(120, CONFIG) },
      {},
    ).clocks!
    const over = all.filter(({ off }) => off)
    expect(over.length).toBeGreaterThan(0)
    expect(over.length).toBeLessThan(all.length)
  })

  it("aren't set for anybody else", () => {
    const { guests, ...left } = before
    const others = guests.map(({ named: _, ...each }) => {
      void _
      return each
    })
    expect(tick(world, { ...left, guests: others }, {}).clocks).toBeNull()
  })

  /** The state just before one of them goes off, where only that one is still to. */
  const beforeRing = (clock: number, minutes: number): GameState => {
    const now = at(set, minutes - 1)
    const all = set.clocks!.all.map((each, i) =>
      i === clock
        ? { at: minutes }
        : { at: each.at, ...(i !== LEFT && { off: true as const }) },
    )
    return { ...now, clocks: { ...set.clocks!, all } }
  }
  const LATEST = { latest: midnight + 2 * DAY }
  const rings = ({ clocks }: GameState) => clocks!.all.some(isRinging)
  const NIGHT = midnight + alarms.hours[4].from
  /** The one in the hallway that is nearest to somebody's bed, and that somebody. */
  const beside = night.guests
    .filter((guest) => !isHim(guest) && guest.room !== null)
    .flatMap((guest) =>
      spots.flatMap((spot, clock) =>
        roomAt(world, middleOf(spot)) === HALLWAY
          ? [{ guest, clock, far: distance(middleOf(spot), guest.place) }]
          : [],
      ),
    )
    .toSorted((one, other) => one.far - other.far)[0]
  const start = beforeRing(beside.clock, NIGHT)
  /** All but Kevin are asleep then. */
  const asleep: GameState = {
    ...start,
    guests: start.guests.map((guest) =>
      isHim(guest)
        ? guest
        : {
            ...{ ...guest, doing: "sleeping", abed: true },
            tired: {
              ...{ ...guest.tired, isFalling: true },
              ...{ level: CONFIG.tiredness.full, at: NIGHT - 1 },
            },
          },
    ),
  }
  const ringing = until(world, asleep, rings, LATEST).at(-1)!
  const neighbor = ({ guests }: GameState) =>
    guests.find(({ id }) => id === beside.guest.id)!

  it("ring at their time, and wake whoever sleeps near if nobody comes", () => {
    expect(minutesOf(ringing)).toBeGreaterThanOrEqual(NIGHT)
    expect(stateOf(ringing, world)).toBe(ringing)
    const woken = until(
      world,
      ringing,
      (state) => Boolean(neighbor(state).heardAlarm),
      LATEST,
    ).at(-1)!
    expect(minutesOf(woken) - minutesOf(ringing)).toBeCloseTo(
      alarms.wakesAfter,
      0,
    )
    expect(neighbor(woken).doing).toEqual({ upset: 0 })
    expect(neighbor(woken).says).toBeDefined()
    expect(stateOf(woken, world)).toBe(woken)
    expect(reasonsOf(neighbor(woken), CONFIG)).toContain("heardAlarm")
    expect(happinessOf(neighbor(woken))).toBe(
      happinessOf(neighbor(ringing)) + CONFIG.stars.heardAlarm,
    )
    // Neither him nor who sleeps far away
    for (const guest of woken.guests)
      if (guest.heardAlarm)
        expect(
          distance(guest.place, middleOf(spots[beside.clock])),
        ).toBeLessThanOrEqual(alarms.wakesWithin * CONFIG.unitsPerTile)
    expect(woken.guests.find(isHim)!.heardAlarm).toBeUndefined()
  })

  it("wake only some at night once the inn has earplugs", () => {
    const { innShop } = CONFIG
    const earplugs = { ...innShop.earplugs, percent: 0 }
    const deaf = { ...CONFIG, innShop: { ...innShop, earplugs } }
    const plugged: GameState = { ...ringing, innOwns: ["earplugs"] }
    let state = plugged
    while (minutesOf(state) < minutesOf(ringing) + alarms.wakesAfter + 2)
      state = tick(world, state, {}, deaf)
    expect(state.guests.some(({ heardAlarm }) => heardAlarm)).toBe(false)
  })

  it("leave him asleep through any other noise", () => {
    const him = { ...kevin, named: "kevin", doing: "sleeping" } as const
    expect(wokenBy("heardKaraoke", him, false, 1)).toBe(him)
  })

  it("run down by themselves, and wake nobody a second time", () => {
    const over = until(world, ringing, (state) => !rings(state), LATEST).at(-1)!
    expect(minutesOf(over) - minutesOf(ringing)).toBeCloseTo(alarms.ringsFor, 0)
    expect(over.clocks!.all[beside.clock].off).toBe(true)
  })

  it("are minded by who is up near one, but not before they have settled in", () => {
    const rung = stepsIn(alarms.ringsFor, CONFIG) - 1
    const mindsOn = (plan: Guest["plan"]) => {
      const { doing: _, abed: __, ...up } = beside.guest
      void [_, __]
      const guest: Guest = {
        ...{ ...up, plan, place: middleOf(spots[beside.clock]) },
        tired: { ...up.tired, isFalling: false },
      }
      const all = ringing.clocks!.all.map((each, i) =>
        i === beside.clock ? { ...each, rings: ringing.step - rung } : each,
      )
      const clocks = { ...ringing.clocks!, all }
      const guests = [guest, ringing.guests.find(isHim)!]
      const after = stepAlarms(world, { ...ringing, clocks, guests }, CONFIG)
      return after.guests[0].heardAlarm === true
    }
    for (const plan of ["comeBack", "goSit", "bringKey"] as const)
      expect(mindsOn(plan)).toBe(true)
    // They may still give the room up, and have nothing to tell of it then.
    for (const plan of ["walk", "inspect", "return", "complain"] as const)
      expect(mindsOn(plan)).toBe(false)
  })

  const atClock = (state: GameState, clock = beside.clock): GameState => {
    const { x, y } = middleOf(spots[clock])
    const place = { x, y: y + CONFIG.unitsPerTile }
    return { ...state, players: [{ ...state.players[0], place }] }
  }
  const tapOf = (state: GameState) =>
    interactionsOf(world, state, state.players[0], CONFIG).tap

  it("are silenced with a press beside the one that rings, and nobody wakes", () => {
    const there = atClock(ringing)
    expect(tapOf(there)).toEqual({ kind: "silence", clock: beside.clock })
    const quiet = tick(world, there, { ann: PRESS })
    expect(rings(quiet)).toBe(false)
    expect(stateOf(quiet, world)).toBe(quiet)
    const later = until(
      world,
      quiet,
      (state) => minutesOf(state) > NIGHT + alarms.ringsFor,
      LATEST,
    ).at(-1)!
    expect(later.guests.some(({ heardAlarm }) => heardAlarm)).toBe(false)
    expect(rings(later)).toBe(false)
  })

  it("are left alone while they only tick", () => {
    expect(tapOf(atClock(asleep))?.kind).not.toBe("silence")
  })

  it("can be silenced with hands full", () => {
    const { litter } = ringing
    const by = ringing.players[0].id
    const [id] = Object.keys(litter)
    const full = {
      ...ringing,
      litter: { ...litter, [id]: { kind: "carried" as const, by } },
    }
    expect(tapOf(atClock(full))?.kind).toBe("silence")
  })

  it("in his room let players in without disturbing him", () => {
    const inside = until(world, beforeRing(0, NIGHT), rings, LATEST).at(-1)!
    const { interiorEntrance, hallwayEntrance } = world.guestRooms[HOME]
    const from = (place: GameState["players"][0]["place"]) => ({
      ...inside,
      players: [{ ...inside.players[0], place }],
    })
    const door = `hallway/${HOME}`
    const open = {
      ...from(hallwayEntrance),
      doors: { ...inside.doors, [door]: true },
    }
    const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
    const walk = { ...PRESS, interactPressed: false, interactHeld: false }
    const enter = (state: GameState) =>
      until(
        world,
        state,
        ({ players }) => roomAt(world, players[0].place) === HOME,
        { ...LATEST, inputs: () => ({ ann: { ...walk, moveY } }) },
      ).at(-1)!
    expect(enter(open).guests.find(isHim)!.disturbed).toBeUndefined()
    const all = inside.clocks!.all.map((each) => ({
      ...{ at: each.at, off: true as const },
    }))
    const silent = { ...open, clocks: { ...inside.clocks!, all } }
    expect(enter(silent).guests.find(isHim)!.disturbed).toBe(true)
  })

  it("don't go off while all players sleep", () => {
    const [ann] = asleep.players
    const inBed = { ...asleep, players: [{ ...ann, inBed: TODAY }] }
    const morning = until(
      world,
      inBed,
      ({ players }) => players[0].inBed === undefined,
      { latest: midnight + DAY + CONFIG.bedtime.wakeAt + 60 },
    )
    expect(morning.some(rings)).toBe(false)
    expect(morning.at(-1)!.guests.some(({ heardAlarm }) => heardAlarm)).toBe(
      false,
    )
  })

  it("go with him, but for one that he has left, and that is gone in the end", () => {
    const gone = (state: GameState): GameState => ({
      ...state,
      guests: state.guests.filter((guest) => !isHim(guest)),
      keys: { ...state.keys, [HOME]: "rack" },
    })
    const left = tick(world, gone(set), {})
    const pending = left.clocks!.all.flatMap(({ off }, i) => (off ? [] : [i]))
    expect(pending).toEqual([LEFT])
    expect(left.clocks!.hasLeft).toBe(true)
    expect(stateOf(left, world)).toBe(left)
    const last = set.clocks!.all[LEFT].at
    const rung = until(world, at(left, last - 1), rings, {
      latest: last + 5,
    }).at(-1)!
    expect(rung.clocks!.all.findIndex(isRinging)).toBe(LEFT)
    const next = at(rung, midnight + 2 * MINUTES_PER_DAY + CONFIG.newDay + 1)
    expect(tick(world, next, {}).clocks).toBeNull()
  })

  it("must be his, and of this inn", () => {
    const clocks = set.clocks!
    for (const wrong of [
      { ...clocks, all: clocks.all.slice(1) },
      { ...clocks, room: HALLWAY },
      { ...clocks, all: clocks.all.with(0, { at: 1, rings: set.step + 9 }) },
      { ...clocks, all: clocks.all.with(0, { at: 1, rings: 1, off: true }) },
    ])
      expect(stateOf({ ...set, clocks: wrong }, world)).toBeNull()
  })
})
