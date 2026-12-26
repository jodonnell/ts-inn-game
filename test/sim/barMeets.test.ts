import { describe, expect, it } from "vitest"
import { isBarSeat } from "@/src/sim/bar"
import { firstBarNight } from "@/src/sim/barTryOut"
import { barStationsIn } from "@/src/sim/barStations"
import { glassesOf } from "@/src/sim/barWork"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { cutPower, isPowerOut } from "@/src/sim/power"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt } from "@/src/sim/world"
import { DAY, HOUR, minutesOf } from "./saturday"

/*
 * What else goes on in the inn, as it begins with guests in the bar: nobody is left there, and
 * all are back in their rooms by the night.
 */

const inSeats = ({ guests }: GameState) =>
  guests.filter(({ plan, seat }) => plan === "sit" && isBarSeat(world, seat))
const busy = (() => {
  let state = firstBarNight(world, { seed: 1, players: ["ann"] })
  while (inSeats(state).length < 3) state = tick(world, state, {})
  return state
})()

/** By hand, or it would be back as soon as there is no storm. */
const outage = (state: GameState): GameState => cutPower(state, true)

const begun = (id: string): GameState =>
  LATER_EVENTS.find((each) => each.id === id)!.start(world, busy, CONFIG)

/** Played on until an hour after midnight, looked at every few seconds. */
const goesOn = (start: GameState) => {
  const until = (Math.floor(minutesOf(start) / DAY) + 1) * DAY + HOUR
  let state = start
  for (let i = 0; minutesOf(state) < until; i += 1) {
    state = tick(world, state, {})
    if (i % 100 === 0) expect(stateOf(state, world)).toBe(state)
  }
  return state
}

describe("with guests in the bar", () => {
  it.each<[string, () => GameState]>([
    ["nothing else", () => busy],
    ["a power cut", () => outage(busy)],
    ...["smoke", "mouse", "dog", "skunk", "bees", "choir", "wedding"].map(
      (id): [string, () => GameState] => [id, () => begun(id)],
    ),
  ])("all are back in their rooms by the night after %s", (_, start) => {
    const late = goesOn(start())
    const ids = busy.guests.map(({ id }) => id)
    const there = late.guests.filter(({ id }) => ids.includes(id))
    expect(there).toHaveLength(ids.length)
    for (const { room, place } of there)
      expect(roomAt(world, place).startsWith(room!)).toBe(true)
  })

  it("smoke has them all leave it", () => {
    let state = begun("smoke")
    const start = state.step
    const ids = inSeats(busy).map(({ id }) => id)
    const areOut = ({ guests }: GameState) =>
      guests
        .filter(({ id }) => ids.includes(id))
        .every(({ plan }) => plan === "getOut" || plan === "outside")
    while (
      !(inSeats(state).length === 0 && areOut(state)) &&
      state.step < start + 60 * CONFIG.stepsPerSecond
    )
      state = tick(world, state, {})
    expect(inSeats(state)).toEqual([])
    expect(areOut(state)).toBe(true)
  })

  it("beer flows without power", () => {
    const tap = barStationsIn(world).find(({ id }) => id === "beer")!
    const { behind } = world.rooms[world.bar!].markers
    const place = { x: middleOf(tap).x, y: behind.y }
    let state = outage({ ...busy, players: [{ id: "ann", place }] })
    const { workSteps } = CONFIG.bar.drinks.beer
    for (let i = 0; i <= workSteps + 1; i += 1)
      state = tick(world, state, {
        ann: {
          ...NO_INPUT,
          ...{ interactPressed: i === 0, interactHeld: i < workSteps },
        },
      })
    expect(isPowerOut(state)).toBe(true)
    expect(glassesOf(state.bar, "ann")).toMatchObject([{ drink: "beer" }])
  })
})
