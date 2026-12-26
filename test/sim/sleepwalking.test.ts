import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep, isUpset } from "@/src/sim/beds"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { laterDay } from "@/src/sim/laterDay"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { startSleepwalk, strayOf } from "@/src/sim/sleepwalking"
import type { GameState } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { whereItGoes } from "@/src/sim/whereTo"
import { distance, roomAt, type Place } from "@/src/sim/world"
import { at, DAY, minutesOf } from "./saturday"
import { beforeWalk, LONGEST, walkerOf, WALKS_AT } from "./sleepwalkNight"
import { guestOf, TAP } from "./states"

const { sleepwalk } = CONFIG
const TILE = CONFIG.unitsPerTile
const HALL = roomAt(world, world.guestRooms["room-1"].hallwayEntrance)
/** Out of the way of everybody. */
const AWAY = world.playerStarts[0]
const frontOf = (room: string): Place => world.guestRooms[room].hallwayEntrance
const doorIdOf = (room: string) => doorOf(world, room)!.id

/** Every state until something is so. */
const playUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
) => {
  const states = [start]
  for (let state = start; !isSo(state); states.push(state)) {
    if (states.length > LONGEST) throw new Error("It never came to that")
    state = tick(world, state, inputs(state))
  }
  return states
}
const walksIn = (room: string) => (state: GameState) => {
  const walker = walkerOf(state)
  return walker !== undefined && roomAt(world, walker.place) === room
}
/** The first state in which they are out in the hallway, with their door shut again. */
const outInHall = (start: GameState) =>
  playUntil(start, (state) => {
    const walker = walkerOf(state)
    return (
      walksIn(HALL)(state) &&
      !walker!.through &&
      !state.doors[doorIdOf(walker!.room)]
    )
  }).at(-1)!

/** The state with the player put somewhere, as if they had walked there. */
const placedAt = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((player) => ({ ...player, place })),
})
const opened = (state: GameState, room: string, isOpen = true): GameState => ({
  ...state,
  doors: { ...state.doors, [doorIdOf(room)]: isOpen },
})
/** Steers along the hallway, a little ahead of them, towards the front of a door. */
const leads =
  (room: string, runs = false) =>
  (state: GameState): Inputs => {
    const [{ place }] = state.players
    const to = frontOf(room)
    const walker = walkerOf(state)
    const isAhead =
      walker &&
      distance(walker.place, place) > sleepwalk.followTiles * TILE - TILE
    const way =
      Math.abs(to.x - place.x) < TILE / 4 ? 0 : Math.sign(to.x - place.x)
    const input: PlayerInput = {
      ...NO_INPUT,
      moveX: isAhead && !runs ? 0 : (way as -1 | 0 | 1),
      ...(runs && { runs }),
    }
    return { ann: input }
  }

describe("the day on which somebody sleepwalks", () => {
  it("must be the day it was drawn for", () => {
    const state = beforeWalk(AWAY)
    expect(stateOf(state, world)).toBe(state)
    const due = [{ id: "sleepwalker", at: WALKS_AT + DAY }]
    const troubles = { ...state.troubles, due }
    expect(stateOf({ ...state, troubles }, world)).toBeNull()
  })

  it("goes by as any other if nobody sleeps", () => {
    const state = { ...beforeWalk(AWAY), guests: [] }
    expect(startSleepwalk(world, state, CONFIG)).toBe(state)
  })

  it.each([1, 2, 3])(
    "can be tried out from right before it: game %i",
    (seed) => {
      const begun = laterDay(world, {
        ...{ seed, players: ["ann"], event: "sleepwalker" },
      })
      expect(stateOf(begun, world)).toBe(begun)
      expect(isNight(begun)).toBe(true)
      expect(strayOf(begun)).toBeUndefined()
      const walks = playUntil(begun, (state) => strayOf(state) !== undefined)
      expect(walks.length).toBeLessThan(stepsIn(20, CONFIG))
      // And there is somebody else for them to go to.
      playUntil(walks.at(-1)!, ({ guests }) =>
        guests.some(({ foundInBed }) => foundInBed),
      )
    },
  )
})

describe("a sleepwalker", () => {
  it("gets up then, goes out into the hallway, and shuts their door", () => {
    const states = playUntil(beforeWalk(AWAY), (state) => !!walkerOf(state))
    expect(minutesOf(states.at(-1)!)).toBeGreaterThanOrEqual(WALKS_AT)
    const out = outInHall(states.at(-1)!)
    expect(out.guests.filter((guest) => !isAsleep(guest))).toHaveLength(1)
  })

  it("gets into somebody's bed if nobody helps, who makes a scene, and it costs both", () => {
    const states = playUntil(beforeWalk(AWAY), ({ guests }) =>
      guests.some(({ foundInBed }) => foundInBed),
    )
    const before = walkerOf(states.at(-2)!)!
    const { doing, id } = before
    expect(doing.sleepwalks).toBe("lies")
    const end = states.at(-1)!
    const host = end.guests.find(({ foundInBed }) => foundInBed)!
    expect(host.room).toBe(doing.to)
    expect(host.id).not.toBe(id)
    expect(isUpset(host.doing)).toBe(true)
    expect(host.says?.line).toBe("whoIsInMyBed")
    expect(reasonsOf(host, CONFIG)).toContain("foundInBed")
    const walker = guestOf(end, id)
    expect(walker.woken).toBe(1)
    // They go home, and all is quiet again.
    const after = playUntil(end, ({ guests }) => guests.every(isAsleep))
    const home = guestOf(after.at(-1)!, id)
    expect(roomAt(world, home.place)).toBe(home.room)
    expect(after.at(-1)!.doors[doorIdOf(host.room!)]).toBe(false)
    for (const state of [...states, ...after].filter((_, i) => i % 7 === 0)) {
      expect(stateOf(state, world)).toBe(state)
      expect(readSave(writeSave(state), { world })).toMatchObject({ ok: true })
    }
  })

  it("takes the door that is open rather than one that is shut", () => {
    const out = outInHall(beforeWalk(AWAY))
    const own = walkerOf(out)!.room
    const usual = playUntil(
      out,
      (state) => walkerOf(state)?.doing.sleepwalks === "lies",
    )
    const last = walkerOf(usual.at(-1)!)!.doing.to!
    const other = Object.keys(world.guestRooms).find(
      (room) => room !== own && room !== last,
    )!
    const invited = playUntil(
      opened(out, other),
      (state) => walkerOf(state)?.doing.sleepwalks === "lies",
    )
    expect(walkerOf(invited.at(-1)!)!.doing.to).toBe(other)
    expect(invited.length).toBeLessThan(usual.length)
  })

  it("turns away from a door that is shut ahead of them, which takes them longer", () => {
    const out = outInHall(beforeWalk(AWAY))
    const isIn = (state: GameState) =>
      walkerOf(state)?.doing.sleepwalks === "in"
    const going = playUntil(out, isIn).at(-1)!
    const { to } = walkerOf(going)!.doing
    // Before they are in it
    const shut = opened({ ...going, guests: out.guests }, to!, false)
    const next = tick(world, shut, {})
    expect(walkerOf(next)!.doing.sleepwalks).toBe("about")
    expect(next.doors[doorIdOf(to!)]).toBe(false)
  })

  it("follows a player beside them home, through the door they have opened", () => {
    const out = outInHall(beforeWalk(AWAY))
    const { id, room, place } = walkerOf(out)!
    // From a few rooms further on
    const far = Object.keys(world.guestRooms)
      .map(frontOf)
      .toSorted((a, b) => distance(b, place) - distance(a, place))[0]
    const astray: GameState = {
      ...out,
      guests: out.guests.map((guest) =>
        guest.id === id ? { ...guest, place: far } : guest,
      ),
    }
    const start = opened(placedAt(astray, far), room)
    const states = playUntil(
      start,
      (state) => walkerOf(state) === undefined,
      leads(room),
    )
    const end = states.at(-1)!
    const home = guestOf(end, id)
    expect(isAsleep(home)).toBe(true)
    expect(roomAt(world, home.place)).toBe(room)
    expect(home.woken).toBeUndefined()
    expect(home.disturbed).toBeUndefined()
    expect(end.guests.some(({ foundInBed }) => foundInBed)).toBe(false)
    expect(end.doors[doorIdOf(room)]).toBe(false)
  })

  it("stays with who is beside them, and is not to be led by who is far off", () => {
    const out = outInHall(beforeWalk(AWAY))
    const { place, id } = walkerOf(out)!
    let near = placedAt(out, place)
    for (let i = 0; i < 40; i += 1) near = tick(world, near, {})
    expect(distance(guestOf(near, id).place, place)).toBeLessThan(TILE)
    let alone = out
    for (let i = 0; i < 40; i += 1) alone = tick(world, alone, {})
    expect(distance(guestOf(alone, id).place, place)).toBeGreaterThan(TILE)
  })

  it("wakes from who runs beside them, which costs them two stars", () => {
    const out = outInHall(beforeWalk(AWAY))
    const { id, place, room } = walkerOf(out)!
    const before = guestOf(out, id)
    const to = Object.keys(world.guestRooms).find((each) => each !== room)!
    const near = placedAt(out, place)
    const walked = tick(world, near, leads(to)(near))
    expect(guestOf(walked, id).woken).toBeUndefined()
    const ran = tick(world, near, leads(to, true)(near))
    const woken = guestOf(ran, id)
    expect(woken.woken).toBe((before.woken ?? 0) + 1)
    expect(woken.says?.line).toBe("wokeInHallway")
    expect(CONFIG.stars.woken).toBe(-2)
    const end = playUntil(ran, ({ guests }) => guests.every(isAsleep)).at(-1)!
    expect(roomAt(world, guestOf(end, id).place)).toBe(room)
    expect(guestOf(end, id).woken).toBe(woken.woken)
  })

  it("wakes from a door that is shut beside them, and not from one far off", () => {
    const out = outInHall(beforeWalk(AWAY))
    const { id, room } = walkerOf(out)!
    const byDoor = (at: string): GameState => ({
      ...opened(placedAt(out, frontOf(at)), at),
    })
    const press = { ann: TAP }
    const slammed = tick(world, byDoor(room), press)
    expect(slammed.doors[doorIdOf(room)]).toBe(false)
    expect(guestOf(slammed, id).woken).toBe(1)
    const far = Object.keys(world.guestRooms).toSorted(
      (a, b) =>
        distance(frontOf(b), frontOf(room)) -
        distance(frontOf(a), frontOf(room)),
    )[0]
    const quiet = tick(world, byDoor(far), press)
    expect(quiet.doors[doorIdOf(far)]).toBe(false)
    expect(guestOf(quiet, id).woken).toBeUndefined()
  })
})

describe("the night on which somebody sleepwalks", () => {
  /** In bed, with the report closed, some time before it. */
  const inBed = (players: readonly string[] = ["ann"]): GameState => {
    const state = beforeWalk(AWAY, players)
    return {
      ...at(state, WALKS_AT - 30),
      players: state.players.map((player) => ({ ...player, inBed: 0 })),
    }
  }

  it("goes by step by step for as long as they are about, and then on", () => {
    const states = playUntil(inBed(), ({ guests }) =>
      guests.some(({ foundInBed }) => foundInBed),
    )
    const first = states.findIndex((state) => walkerOf(state))
    expect(minutesOf(states[first - 1])).toBeLessThan(WALKS_AT)
    const about = states.slice(first)
    about.slice(1).forEach(({ step }, i) => {
      expect(step - about[i].step).toBe(1)
    })
    expect(about.at(-1)!.players[0].inBed).toBe(0)
    const morning = tick(world, tick(world, about.at(-1)!, {}), {})
    expect(morning.step - about.at(-1)!.step).toBeGreaterThan(
      CONFIG.bedtime.nightSteps,
    )
  })

  it("lets players get up to see to them, and go to bed again", () => {
    const up = playUntil(inBed(["ann", "bob"]), (state) => !!walkerOf(state))
    const press = { ann: TAP }
    const risen = tick(world, up.at(-1)!, press)
    expect(risen.players.map(({ inBed }) => inBed)).toEqual([undefined, 0])
    const again = tick(world, risen, press)
    expect(again.players[0].inBed).toBe(0)
    expect(stateOf(again, world)).toBe(again)
  })
})

describe("what helps a sleepwalker", () => {
  const shownTo = (state: GameState) =>
    whereItGoes(world, state, state.players[0], CONFIG)

  it("is shown: the way to them, and in the hallway the door of their own room", () => {
    const out = outInHall(beforeWalk(AWAY))
    const { room } = walkerOf(out)!
    const [hallwayDoor] = world.rooms[HALL].doors.filter(
      ({ to }) => to.room === roomAt(world, world.desk),
    )
    expect(shownTo(placedAt(out, world.desk)).door).toBe(hallwayDoor.id)
    const [other] = Object.keys(world.guestRooms).filter(
      (each) => each !== room,
    )
    const there = placedAt(out, frontOf(other))
    expect(shownTo(there)).toEqual({ goals: [], door: doorIdOf(room) })
  })

  it("is shown no more once they are on their way home", () => {
    const out = outInHall(beforeWalk(AWAY))
    const { place, room } = walkerOf(out)!
    const home = tick(world, opened(placedAt(out, place), room), {})
    expect(walkerOf(home)!.doing.sleepwalks).toBe("home")
    expect(shownTo(home).door).toBeNull()
  })
})
