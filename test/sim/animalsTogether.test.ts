import { describe, expect, it } from "vitest"
import { releaseBees } from "@/src/sim/bees"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { bringBackGoose, isLooseGoose } from "@/src/sim/goose"
import { sendHen } from "@/src/sim/hen"
import { isLoose } from "@/src/sim/mice"
import { bringMouse } from "@/src/sim/pileUp"
import { bringRaccoon } from "@/src/sim/raccoon"
import { innWorld as world } from "@/src/sim/rooms"
import { mostRubbishIn } from "@/src/sim/rubbishMouse"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isTrevorOut } from "@/src/sim/trevor"
import { HOUR, minutesOf, until } from "./saturday"
import { trevorsDay } from "./trevorsDay"

/*
 * Two events may come on one day, and what came the day before may still be about. So all
 * animals get along: each has a place of its own in the state, and goes in the end.
 */

const start = trevorsDay(["ann", "bob"])
const percy = start.guests.find(({ named }) => named === "percy")!
const [NEST] = Object.keys(world.guestRooms).filter(
  (room) => room !== percy.room && !Object.hasOwn(start.mice, room),
)
const trevorOut = until(world, start, isTrevorOut, {
  latest: minutesOf(start) + 3 * HOUR,
}).at(-1)!
/** All of them at once, with a mouse that came for rubbish in the night before. */
const zoo = (): GameState => {
  const { guestDestination: place } = world.guestRooms[NEST]
  const nested = { place, random: 3, sits: 1, nested: true } as const
  const nesting = {
    ...trevorOut,
    mice: { ...trevorOut.mice, [NEST]: nested },
  }
  const mouse = bringMouse(world, nesting, CONFIG, true)
  const goose = bringBackGoose(world, mouse, CONFIG)
  const raccoon = bringRaccoon(world, goose, CONFIG)
  return releaseBees(world, sendHen(world, raccoon, CONFIG))
}
/** What of them is about. */
const aboutIn = ({ mice, goose, raccoon, trevor, hen, bees }: GameState) => ({
  mice: Object.values(mice).filter(isLoose).length,
  goose: isLooseGoose(goose),
  raccoon: raccoon !== undefined,
  trevor: isLoose(trevor),
  hen: hen?.bird !== undefined,
  bees: bees !== undefined,
})

describe("all animals in one game", () => {
  it("are about together, and none takes the place of another", () => {
    const state = zoo()
    expect(aboutIn(state)).toEqual({
      ...{ mice: 2, goose: true, raccoon: true },
      ...{ trevor: true, hen: true, bees: true },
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
      ...{ trevor: false, hen: false, bees: false },
    })
  })

  it("has the mouse for rubbish pass by who has a mouse of their own", () => {
    const full = { ...start, bins: { ...start.bins, [percy.room!]: 3 } }
    expect(mostRubbishIn(world, full, CONFIG)).toBeNull()
  })
})
