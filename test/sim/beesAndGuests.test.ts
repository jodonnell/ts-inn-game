import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { releaseBees } from "@/src/sim/bees"
import { CONFIG } from "@/src/sim/config"
import { isBoardedUp } from "@/src/sim/doors"
import { randomBelow } from "@/src/shared/sim/random"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { guestIn, morning, NEVER, ROOM, untilSo } from "./downstairs"
import { HOUR, minutesOf } from "./saturday"
import { asleepSince } from "./tired"

const LOBBY = roomAt(world, world.desk)
const HALL_DOOR = world.rooms.lobby.doors.find(
  ({ to }) => to.room === "hallway",
)!.id
const HOME = world.guestRooms[ROOM].guestDestination
const TILE = CONFIG.unitsPerTile
/** Bees that stay where they are for as long as a test takes. */
const withBees = (state: GameState, place: Place): GameState => ({
  ...state,
  bees: { place, random: 1, rests: CONFIG.bees.rests.to },
})
/** Until something is so, with bees that never move on. */
const besetUntil = (
  start: GameState,
  place: Place,
  isSo: (guest: Guest) => boolean,
) => {
  const states = [withBees(start, place)]
  while (!isSo(guestIn(states.at(-1)!))) {
    if (states.length > stepsIn(2 * HOUR, CONFIG))
      throw new Error("It never came to that")
    states.push(tick(world, withBees(states.at(-1)!, place), {}, NEVER))
  }
  return states
}
const inRoom = (tiles: number): Place => ({
  x: HOME.x,
  y: HOME.y + tiles * TILE,
})

describe("a guest with bees in their room", () => {
  const start = morning()
  const states = besetUntil(start, inRoom(0), ({ plan }) => plan === "sit")

  it("shouts, and runs from them down to a seat in the lobby", () => {
    const shouts = states.map((state) => guestIn(state).says?.line)
    expect(shouts).toContain("beesInMyRoom")
    expect(roomAt(world, guestIn(states.at(-1)!).place)).toBe(LOBBY)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })

  it("stays down there for as long as they are, and then goes back up", () => {
    let state = states.at(-1)!
    const long = CONFIG.lobby.lasts.to + 60
    for (let i = 0; i < stepsIn(long, CONFIG); i += 1)
      state = tick(world, withBees(state, inRoom(0)), {}, NEVER)
    expect(guestIn(state).plan).toBe("sit")
    const { bees: _, ...calm } = state
    void _
    const after = untilSo(calm, (each) => guestIn(each).plan === "stay", NEVER)
    expect(roomAt(world, guestIn(after.at(-1)!).place)).toBe(ROOM)
    expect(guestIn(after.at(-1)!).says?.line).not.toBe("beesInMyRoom")
  })

  it("sleeps through it", () => {
    const asleep = morning({ change: asleepSince(9 * HOUR) })
    let state = asleep
    for (let i = 0; i < 100; i += 1)
      state = tick(world, withBees(state, inRoom(0)), {}, NEVER)
    expect(guestIn(state)).toMatchObject({ plan: "stay", doing: "sleeping" })
    expect(guestIn(state).stung).toBeUndefined()
  })
})

describe("a guest in the lobby with bees", () => {
  const down = besetUntil(morning(), inRoom(0), ({ plan }) => plan === "sit")
  const { bees: _, ...sits } = down.at(-1)!
  void _

  it("goes up to their room, and doesn't come down before they are gone", () => {
    const up = besetUntil(sits, world.desk, ({ plan }) => plan === "stay")
    expect(roomAt(world, guestIn(up.at(-1)!).place)).toBe(ROOM)
    for (const state of up) expect(stateOf(state, world)).toBe(state)
  })

  it("is stung if they come too near, once, and thinks less of the inn", () => {
    const guest = guestIn(sits)
    const near = { x: guest.place.x + TILE / 2, y: guest.place.y }
    const stung = tick(world, withBees(sits, near), {}, NEVER)
    expect(guestIn(stung).stung).toBe(true)
    expect(guestIn(stung).says).toEqual({
      line: "beesStungMe",
      since: stung.step,
    })
    expect(stateOf(stung, world)).toBe(stung)
    const [before, after] = [sits, stung].map((each) => stayOf(guestIn(each))!)
    expect(after.reasons).toContain("stung")
    expect(after.stars - before.stars).toBe(CONFIG.stars.stung)
    const far = { ...near, x: near.x + 4 * TILE }
    expect(guestIn(tick(world, withBees(sits, far), {}, NEVER)).stung).toBe(
      undefined,
    )
  })
})

it.each([1, 2, 3])(
  "a whole day of bees, with doors left open anyhow, ends well for all: %i",
  (seed) => {
    const rooms = Object.keys(world.guestRooms)
    let state = releaseBees(world, {
      ...morning({ rooms, seed, players: { ann: world.desk } }),
      troubles: { random: seed, day: 0, due: [], seen: [] },
    })
    // A door that is boarded up stays shut.
    const ids = Object.keys(state.doors).filter(
      (id) => !isBoardedUp(world, state, id, CONFIG),
    )
    let random = seed
    let fled = 0
    while (minutesOf(state) < CONFIG.bees.leavesAt + 2 * HOUR) {
      if (state.step % 150 === 0) {
        const door = randomBelow(random, ids.length)
        const open = randomBelow(door.random, 3)
        random = open.random
        const doors = { ...state.doors, [ids[door.value]]: open.value > 0 }
        // But the way to the rooms is open
        state = { ...state, doors: { ...doors, [HALL_DOOR]: true } }
      }
      const says = state.guests.map((guest) => guest.says?.line)
      state = tick(world, state, {}, NEVER)
      fled += state.guests.filter(
        (guest, i) =>
          guest.says?.line === "beesInMyRoom" && says[i] !== "beesInMyRoom",
      ).length
      if (state.step % 7 === 0) expect(stateOf(state, world)).toBe(state)
    }
    expect(state.bees).toBeUndefined()
    expect(fled).toBeGreaterThan(0)
    expect(fled).toBeLessThan(40)
    for (const { plan } of state.guests)
      expect(["goSit", "sit", "getCoffee"]).not.toContain(plan)
  },
)
