import { describe, expect, it } from "vitest"
import { releaseBees } from "@/src/sim/bees"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { bringBackGoose, isLooseGoose } from "@/src/sim/goose"
import { sendHen } from "@/src/sim/hen"
import { isLoose } from "@/src/sim/mice"
import { bringMouse } from "@/src/sim/pileUp"
import { bringRaccoon } from "@/src/sim/raccoon"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { HOUR } from "./saturday"

/*
 * Two events may come on one day, and what came the day before may still be about. So all
 * animals get along: each has a place of its own in the state, and goes in the end.
 */

/** Noon on the first day on which anything can go wrong by chance, in a tidy, empty inn. */
const quietNoon = (): GameState => {
  const day = CONFIG.troubles.fromDay
  const noon = day * MINUTES_PER_DAY + 12 * 60
  const game = createGame(world, { seed: 1, players: ["ann", "bob"] })
  return {
    ...game,
    step: stepsIn(noon - CONFIG.startMinute, CONFIG),
    ...{ guests: [], mud: [], goose: "gone" },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    fire: { fed: noon, work: 0 },
    // All of these are as drawn for the day, and there is nothing to come on it.
    arrivals: { day, came: 0, due: [] },
    troubles: { ...game.troubles, day },
    phone: { ...game.phone, day },
  }
}

const start = quietNoon()
const [NEST] = Object.keys(world.guestRooms).filter(
  (room) => !Object.hasOwn(start.mice, room),
)
/** All of them at once, with a mouse that came for rubbish in the night before. */
const zoo = (): GameState => {
  const { guestDestination: place } = world.guestRooms[NEST]
  const nested = { place, random: 3, sits: 1, nested: true } as const
  const nesting = {
    ...start,
    mice: { ...start.mice, [NEST]: nested },
  }
  const mouse = bringMouse(world, nesting, CONFIG, true)
  const goose = bringBackGoose(world, mouse, CONFIG)
  const raccoon = bringRaccoon(world, goose, CONFIG)
  return releaseBees(world, sendHen(world, raccoon, CONFIG))
}
/** What of them is about. */
const aboutIn = ({ mice, goose, raccoon, hen, bees }: GameState) => ({
  mice: Object.values(mice).filter(isLoose).length,
  goose: isLooseGoose(goose),
  raccoon: raccoon !== undefined,
  hen: hen?.bird !== undefined,
  bees: bees !== undefined,
})

describe("all animals in one game", () => {
  it("are about together, and none takes the place of another", () => {
    const state = zoo()
    expect(aboutIn(state)).toEqual({
      ...{ mice: 2, goose: true, raccoon: true },
      ...{ hen: true, bees: true },
    })
    expect(stateOf(state, world)).toBe(state)
  })

  it("are all gone by the next day, and leave a right state at any time", () => {
    let state = zoo()
    const steps = stepsIn(24 * HOUR, CONFIG)
    for (let i = 0; i < steps; i += 1) {
      state = tick(world, state, {})
      if (i % 100 === 0 && stateOf(state, world) === null)
        throw new Error(`Wrong after ${i} steps`)
    }
    expect(aboutIn(state)).toEqual({
      ...{ mice: 0, goose: false, raccoon: false },
      ...{ hen: false, bees: false },
    })
  })
})
