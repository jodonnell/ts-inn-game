import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isInDoorway, pressDoor } from "@/src/sim/doors"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isInStreet, middleOf, roomAt } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR, minutesOf, NOBODY_COMES } from "./saturday"

const { firstDay, comes, goes, speed } = CONFIG.maid

/** The inn with nobody staying in it and nothing to do, at so many minutes of a day. */
const emptyInn = (day: number, minute: number, seed = 1): GameState => {
  const game = createGame(world, { seed, players: ["ann"] })
  const empty: GameState = {
    ...{ ...game, guests: [], mud: [], ...NOBODY_COMES },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    leaks: Object.fromEntries(
      Object.keys(game.leaks).map((room) => [room, "fixed"]),
    ),
    fixtures: Object.fromEntries(
      Object.keys(game.fixtures).map((id) => [id, { done: true, work: 0 }]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    bins: Object.fromEntries(Object.keys(game.bins).map((id) => [id, 0])),
  }
  return at(empty, day * DAY + minute)
}

/** Every state from one until so many minutes of the clock. */
const playUntil = (start: GameState, minutes: number) => {
  const states = [start]
  while (minutesOf(states.at(-1)!) < minutes)
    states.push(tick(world, states.at(-1)!, {}))
  return states
}
const timeOf = (state: GameState) => minutesOf(state) % MINUTES_PER_DAY
const isHere = ({ maid }: GameState) => maid.here !== undefined

describe("Sally", () => {
  it("doesn't come on the first day", () => {
    const states = playUntil(emptyInn(firstDay - 1, 9 * HOUR), 17 * HOUR)
    expect(states.some(isHere)).toBe(false)
  })

  const seeds = [1, 2, 3, 4]
  const days = seeds.map((seed) =>
    playUntil(emptyInn(firstDay, 9 * HOUR, seed), firstDay * DAY + 17 * HOUR),
  )

  it("comes in late and leaves early on each day after it", () => {
    for (const states of days) {
      const there = states.filter(isHere)
      const [first, last] = [there[0], there.at(-1)!]
      expect(timeOf(first)).toBeGreaterThanOrEqual(comes.from)
      expect(timeOf(first)).toBeLessThan(comes.to + 1)
      expect(timeOf(last)).toBeGreaterThanOrEqual(goes.from)
      // With the time it takes her to the end of the street
      expect(timeOf(last)).toBeLessThan(goes.to + 30)
      expect(isHere(states.at(-1)!)).toBe(false)
    }
    // She is due at 9, and to stay until 4.
    expect(comes.from).toBeGreaterThan(9 * HOUR)
    expect(goes.to).toBeLessThan(16 * HOUR)
  })

  it("doesn't come at the same time every day", () => {
    const times = days.map((states) => timeOf(states.find(isHere)!))
    expect(new Set(times).size).toBeGreaterThan(1)
  })

  it("comes from the end of the street and goes off there", () => {
    const there = days[0].filter(isHere)
    for (const { maid } of [there[0], there.at(-1)!]) {
      const { x, y } = maid.here!.place
      expect(Math.abs(x - world.wayOut!.x)).toBeLessThanOrEqual(speed)
      expect(Math.abs(y - world.wayOut!.y)).toBeLessThanOrEqual(speed)
    }
  })

  it("walks half as fast as a player", () => {
    expect(speed).toBe(CONFIG.playerSpeed / 2)
    const there = days[0].filter(isHere)
    const far = there.slice(1).map(({ maid }, i) => {
      const [now, was] = [maid.here!.place, there[i].maid.here!.place]
      return Math.hypot(now.x - was.x, now.y - was.y)
    })
    expect(Math.max(...far)).toBeGreaterThan(speed - 2)
    expect(Math.max(...far)).toBeLessThan(speed + 2)
  })

  it("stands out front while there is nothing to do", () => {
    const noon = days[0].find((state) => timeOf(state) >= 12 * HOUR)!
    expect(noon.maid.here!.place).toEqual(world.smokingSpot)
    expect(isInStreet(world, world.smokingSpot!)).toBe(true)
  })

  it("changes nothing else that is drawn", () => {
    const start = emptyInn(firstDay, 9 * HOUR)
    expect(days[0].at(-1)!.random).toBe(start.random)
  })

  it("has a state that others take, and writes to none", () => {
    for (const state of days[0]) expect(stateOf(state, world)).toBe(state)
    const there = days[0].find(isHere)!
    expect(frozenTick(world, there).maid).toEqual(tick(world, there, {}).maid)
  })

  it("has no door shut on her", () => {
    const hall = world.rooms.lobby.doors.find(
      ({ to }) => to.room === "hallway",
    )!
    const [door, place] = [hall.id, middleOf(hall.doorway!)]
    const noon = days[0].find((state) => timeOf(state) >= 12 * HOUR)!
    const inIt: GameState = {
      ...{ ...noon, doors: { ...noon.doors, [door]: true } },
      maid: { ...noon.maid, here: { place } },
    }
    expect(["lobby", "hallway"]).toContain(roomAt(world, place))
    expect(isInDoorway(hall, inIt, CONFIG)).toBe(true)
    const tap = { kind: "door", door, opens: false } as const
    expect(pressDoor(world, inIt, tap, CONFIG)[door]).toBe(true)
  })
})
