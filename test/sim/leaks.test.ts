import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { bedOf } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { dayOf, playStepAt, stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { bucketsIn } from "@/src/sim/buckets"
import { laterDay } from "@/src/sim/laterDay"
import { leakSpots } from "@/src/sim/leaks"
import { isRoofPuddle } from "@/src/sim/mud"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { stormStrengthAt } from "@/src/sim/storm"
import { tick } from "@/src/sim/tick"
import { isStuck } from "@/src/sim/walking"
import { rainOn } from "@/src/sim/weather"
import { findRoom, isInStreet, isOn, middleOf, roomAt } from "@/src/sim/world"
import {
  after,
  bucketAt,
  dripping,
  leakyDay,
  LEAKS_AT,
  overBed,
  overFloor,
  RAIN,
} from "./leakyDay"
import { at, DAY, fridayNight } from "./saturday"
import { asleepSince } from "./tired"

const { leaks: rules } = CONFIG
const HALLWAY = roomAt(world, world.guestRooms["room-1"].hallwayEntrance)
const LOBBY = roomAt(world, world.desk)
const spots = leakSpots(world, CONFIG)
const spotOf = (id: string) => spots.find((spot) => spot.id === id)!
const steps = (minutes: number) => stepsIn(minutes, CONFIG)
const puddlesIn = ({ mud }: GameState) => mud.filter(isRoofPuddle)
const wrong = (state: GameState) => stateOf(state, world) === null

describe("where the roof can leak", () => {
  it("is over each guest's bed, and over open floor of the hallway and the lobby", () => {
    for (const room of Object.keys(world.guestRooms)) {
      const bed = bedOf(world, room)!
      expect(overBed(room).bed).toBe(bed.id)
      expect(isOn(overBed(room), bed)).toBe(true)
    }
    for (const room of [HALLWAY, LOBBY]) {
      const all = spots.filter((spot) => spot.room === room)
      expect(all.length).toBeGreaterThan(2)
      for (const spot of all) {
        expect(findRoom(world, spot)).toBe(room)
        expect(isStuck(spot, world.rooms[room], CONFIG)).toBe(false)
      }
    }
    expect(new Set(spots.map(({ id }) => id)).size).toBe(spots.length)
  })
})

describe("the roof that leaks", () => {
  const started = after(leakyDay(-1), steps(2))
  const { over } = rules
  const count = over.beds + over.hallway + over.lobby

  it("does in more places than there are buckets, over some beds too", () => {
    expect(leakyDay(-1).leaks).toEqual({})
    const all = Object.keys(started.leaks).map(spotOf)
    expect(all).toHaveLength(count)
    expect(all.filter(({ bed }) => bed)).toHaveLength(over.beds)
    expect(all.filter(({ room }) => room === HALLWAY)).toHaveLength(
      over.hallway,
    )
    expect(all.filter(({ room }) => room === LOBBY)).toHaveLength(over.lobby)
    const buckets = Object.values(started.buckets)
    expect(buckets).toHaveLength(rules.buckets)
    expect(buckets.length).toBeLessThan(count)
    // They stand ready together, empty, where somebody can get at them.
    expect(bucketsIn(world, started, HALLWAY, CONFIG)).toHaveLength(
      rules.buckets,
    )
    expect(buckets.every(({ water }) => water === 0)).toBe(true)
    expect(stateOf(started, world)).toBe(started)
  })

  it("does in one place after another, the same in the same game", () => {
    const waits = Object.values(started.leaks)
    expect(waits.filter((wait) => wait >= 0)).toHaveLength(1)
    expect(new Set(waits).size).toBe(count)
    expect(after(leakyDay(-1), steps(2)).leaks).toEqual(started.leaks)
  })

  it("spares rooms that are closed", () => {
    const [open, ...closedRooms] = Object.keys(world.guestRooms)
    const start: GameState = {
      ...{ ...leakyDay(-1), closedRooms },
      stormHit: Object.fromEntries(closedRooms.map((room) => [room, 1])),
    }
    const beds = Object.keys(after(start, steps(2)).leaks)
      .map(spotOf)
      .filter(({ bed }) => bed)
    expect(beds.map(({ room }) => room)).toEqual([open])
  })

  it("stops with the rain, and leaves the buckets there until the next day", () => {
    const { id } = overFloor(HALLWAY)
    const wet = {
      ...dripping([id]),
      buckets: { "bucket-1": bucketAt(overFloor(HALLWAY), 9) },
    }
    const over = after(at(wet, RAIN.until - 0.5), steps(1))
    expect(over.leaks).toEqual({})
    expect(over.buckets["bucket-1"].water).toBeGreaterThan(9)
    expect(stateOf(over, world)).toBe(over)
    const night = at(
      over,
      dayOf(LEAKS_AT, CONFIG) * DAY + DAY + CONFIG.newDay - 0.5,
    )
    expect(after(night, steps(1)).buckets).toEqual({})
  })
})

describe("a leak over a floor", () => {
  const spot = overFloor(HALLWAY)
  const wet = after(dripping([spot.id]), rules.spillSteps)

  it("makes a puddle under it, and more around that for as long as it isn't seen to", () => {
    expect(puddlesIn(after(dripping([spot.id]), rules.spillSteps - 1))).toEqual(
      [],
    )
    expect(puddlesIn(wet)).toHaveLength(1)
    expect(middleOf(puddlesIn(wet)[0])).toEqual({ x: spot.x, y: spot.y })
    expect(stateOf(wet, world)).toBe(wet)
    const later = puddlesIn(after(wet, 12 * rules.spillSteps))
    expect(later.length).toBeGreaterThan(1)
    expect(later.length).toBeLessThanOrEqual(rules.mostPuddles)
    for (const puddle of later)
      expect(roomAt(world, middleOf(puddle))).toBe(HALLWAY)
  })

  it("drips into a bucket under it instead, until that is full", () => {
    const buckets = { "bucket-1": bucketAt(spot, rules.holds - 5) }
    const start = dripping([spot.id], { buckets })
    const full = after(start, 5)
    expect(full.buckets["bucket-1"].water).toBe(rules.holds)
    expect(full.leaks[spot.id]).toBe(0)
    expect(puddlesIn(full)).toEqual([])
    const runsOver = after(full, rules.spillSteps)
    expect(runsOver.buckets["bucket-1"].water).toBe(rules.holds)
    expect(puddlesIn(runsOver)).toHaveLength(1)
  })
})

describe("a leak over a bed", () => {
  const ROOM = "room-2"
  const spot = overBed(ROOM)
  const bed = bedOf(world, ROOM)!

  it("soaks one that nobody has, which needs clean sheets then", () => {
    const dry = after(dripping([spot.id]), rules.spillSteps - 1)
    expect(dry.fixtures[bed.id].done).toBe(true)
    const wet = after(dry, 1)
    expect(wet.fixtures[bed.id]).toEqual({
      done: false,
      work: 0,
      linen: "used",
    })
    expect(puddlesIn(wet)).toEqual([])
    expect(stateOf(wet, world)).toBe(wet)
  })

  const [HOME] = Object.keys(world.guestRooms).filter((room) =>
    fridayNight(world).guests.some((guest) => guest.room === room),
  )
  /** The guest of a room, up and in it. */
  const lodger = (change: Partial<Guest> = {}): Guest => ({
    ...fridayNight(world).guests.find(({ room }) => room === HOME)!,
    ...{ checksOut: 9, alarm: 9 * DAY, abed: undefined },
    ...{
      doing: "working",
      place: world.guestRooms[HOME].atDesk!,
      plan: "stay",
    },
    ...change,
  })
  const soaked = (guest: Guest) => {
    const { abed, ...given } = guest
    const start: GameState = {
      ...dripping([overBed(HOME).id]),
      guests: [abed ? guest : given],
    }
    return after(start, rules.spillSteps)
  }

  it("has a guest who is there shout and mind it, once a stay", () => {
    const state = soaked(lodger())
    const [guest] = state.guests
    expect(guest.wetBed).toBe(true)
    expect(guest.says?.line).toBe("rainsOnMyBed")
    expect(state.fixtures[bedOf(world, HOME)!.id]).toEqual({
      ...{ done: false, work: 0 },
    })
    expect(stateOf(state, world)).toBe(state)
    const { wetBed: _, ...dry } = guest
    void _
    expect(happinessOf(guest) - happinessOf(dry)).toBe(CONFIG.stars.wetBed)
    const later = after(state, rules.spillSteps)
    expect(later.guests[0].says?.line).not.toBe("rainsOnMyBed")
    expect(later.guests[0].wetBed).toBe(true)
  })

  it("drips on who sleeps there, whose bed is left as it is, without a word", () => {
    const state = soaked(lodger(asleepSince(LEAKS_AT + 60)))
    expect(state.guests[0].wetBed).toBe(true)
    expect(state.guests[0].says).toBeUndefined()
    expect(state.fixtures[bedOf(world, HOME)!.id].done).toBe(true)
  })

  it("goes unseen by who is out, but their bed is to be made", () => {
    const state = soaked(lodger({ plan: "wait", place: world.desk }))
    expect(state.guests[0].wetBed).toBeUndefined()
    expect(state.fixtures[bedOf(world, HOME)!.id].done).toBe(false)
  })

  it("leaves it dry with a bucket on it", () => {
    const buckets = { "bucket-1": bucketAt(spot) }
    const state = after(dripping([spot.id], { buckets }), 2 * rules.spillSteps)
    expect(state.fixtures[bed.id].done).toBe(true)
  })

  it("leaves one alone that has been stripped", () => {
    const bare = { done: false, work: 0, linen: "none" as const }
    const start = dripping([spot.id])
    const fixtures = { ...start.fixtures, [bed.id]: bare }
    const state = after({ ...start, fixtures }, 2 * rules.spillSteps)
    expect(state.fixtures[bed.id]).toEqual(bare)
  })
})

describe("a save of a day on which the roof leaks", () => {
  const spot = overFloor(HALLWAY)
  const leaking = after(
    dripping([spot.id], {
      places: [spot, spot],
      buckets: {
        "bucket-1": { kind: "carried", by: "ann", water: 7 },
        "bucket-2": bucketAt(overBed("room-2"), 5),
      },
    }),
    rules.spillSteps + 3,
  )

  it("keeps the leaks, the water and the buckets", () => {
    const read = readSave(writeSave(leaking), { world })
    expect(read).toEqual({ ok: true, state: leaking })
    const dry = JSON.parse(writeSave(fridayNight(world))) as {
      state: object
    }
    expect(dry.state).not.toHaveProperty("leaks")
    expect(dry.state).not.toHaveProperty("buckets")
  })

  it("says of each no more than its number, where it is and how wet it is", () => {
    const { state } = JSON.parse(writeSave(leaking)) as {
      state: Record<"leaks" | "buckets" | "mud", unknown>
    }
    const number = expect.any(Number) as unknown
    expect(state.leaks).toEqual([[number, number]])
    expect(state.buckets).toEqual([
      [0, "ann", 7],
      [1, "room-2", number, number, number],
    ])
    expect(state.mud).toEqual([[number, spot.id, 0]])
  })

  it("gives the bucket in a player's hand to the other one as they swap", () => {
    const { buckets } = swapPlayers(leaking)
    expect(buckets["bucket-1"]).toEqual({
      kind: "carried",
      by: "bob",
      water: 7,
    })
    expect(buckets["bucket-2"]).toEqual(leaking.buckets["bucket-2"])
  })
})

describe("the check of a state", () => {
  const { id } = overFloor(HALLWAY)
  const fine = dripping([id], {
    buckets: { "bucket-1": bucketAt(overFloor(HALLWAY)) },
  })

  it("refuses leaks and buckets that can't be", () => {
    expect(wrong(fine)).toBe(false)
    const dry = { ...fine.troubles, due: [] }
    expect(wrong({ ...fine, troubles: dry })).toBe(true)
    expect(wrong({ ...fine, leaks: { nowhere: 0 } })).toBe(true)
    expect(wrong({ ...fine, leaks: { [id]: rules.spillSteps } })).toBe(true)
    const [bucket] = Object.values(fine.buckets)
    const none: readonly GameState["buckets"][] = [
      { "bucket-0": bucket },
      { "bucket-1": { ...bucket, water: rules.holds + 1 } },
      { "bucket-1": { kind: "carried" as const, by: "nobody", water: 0 } },
    ]
    for (const buckets of none) expect(wrong({ ...fine, buckets })).toBe(true)
    expect(isInStreet(world, overFloor(HALLWAY))).toBe(false)
  })
})

describe("a game that begins shortly before the roof leaks", () => {
  const start = laterDay(world, {
    ...{ seed: 2, players: ["p1", "p2"], event: "roof-leaks" },
  })

  it("does so in the rain that is planned, with somebody there to mind it", () => {
    expect(stateOf(start, world)).toBe(start)
    expect(stormStrengthAt(playStepAt(start), CONFIG)).toBeGreaterThan(0)
    expect(start.guests.some(({ room }) => room !== null)).toBe(true)
    expect(start.leaks).toEqual({})
    const state = after(start, stepsIn(35, CONFIG))
    expect(Object.keys(state.leaks).length).toBeGreaterThan(rules.buckets)
    expect(stateOf(state, world)).toBe(state)
  })

  it("comes to an end by itself, also if nobody sees to anything", () => {
    let state = start
    const { day } = state.troubles
    const { over } = rainOn(day, CONFIG)!
    while (dayOf(timeOf(state, CONFIG), CONFIG) === day) {
      state = tick(world, state, {})
      if (state.step % 200 === 0) expect(stateOf(state, world)).toBe(state)
      if (timeOf(state, CONFIG) > over) expect(state.leaks).toEqual({})
    }
    expect(state.buckets).toEqual({})
    // What it did to beds and floors is left to clean up.
    expect(state.mud.some(isRoofPuddle)).toBe(true)
  })
})

describe("the time at which the roof is to leak", () => {
  const { from, over } = rainOn(2, CONFIG)!
  const leaksAt = (at: number) => {
    const state = leakyDay(0)
    const due = [{ id: "roof-leaks", at }]
    return { ...state, troubles: { ...state.troubles, due } }
  }

  it("must be in the rain", () => {
    expect(wrong(leaksAt(from))).toBe(false)
    expect(wrong(leaksAt(from - 1))).toBe(true)
    expect(wrong(leaksAt(over))).toBe(true)
  })
})
