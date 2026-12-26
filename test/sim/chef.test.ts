import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isInDoorway } from "@/src/sim/doors"
import { kitchenPiece } from "@/src/sim/pass"
import { isWithin } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { roomAt, type InnDoor } from "@/src/sim/world"
import { KITCHEN, MORNING, OPEN } from "./breakfastTime"
import { emptyInn, playUntil } from "./sallysDay"
import { DAY, minutesOf } from "./saturday"

/* When the chef is there, and where: see chef.ts. */

const { comes, goes } = CONFIG.chef
/** A little before he comes on a morning on which nobody wants anything. */
const early = (hired = [MORNING]): GameState => ({
  ...{ ...emptyInn(MORNING, comes - 5), ...OPEN },
  chef: { hired },
})
const hereIn = (state: GameState) => state.chef?.here
const roomOf = (state: GameState) => {
  const here = hereIn(state)
  return here && roomAt(world, here.place)
}
const states = playUntil(early(), MORNING * DAY + goes)
const there = states.filter(hereIn)

describe("a morning of the chef on which nobody wants breakfast", () => {
  it("begins when he is due, and leads him through the lobby and the passage into the kitchen", () => {
    expect(minutesOf(there[0])).toBeCloseTo(MORNING * DAY + comes, 0)
    const rooms = there.map(roomOf)
    const ways = rooms.filter((room, i) => room !== rooms[i - 1])
    const way = ["street", "lobby", world.passage!]
    expect(ways).toEqual([...way, KITCHEN, ...way.toReversed()])
  })

  it("has him sit down on the stool for a coffee, and then go home early", () => {
    const stool = kitchenPiece(world, "stool")!
    const sits = there.filter((state) => hereIn(state)!.sits)
    expect(sits.length).toBeGreaterThanOrEqual(CONFIG.chef.coffeeSteps)
    expect(isWithin(hereIn(sits[60])!.place, stool)).toBe(true)
    expect(hereIn(states.at(-1)!)).toBeUndefined()
    expect(minutesOf(there.at(-1)!)).toBeLessThan(MORNING * DAY + goes - 60)
  })

  it("is right in every state, and saved wherever he is", () => {
    for (const state of there.filter((_, i) => i % 23 === 0)) {
      expect(stateOf(state, world)).toBe(state)
      expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    }
  })

  it("shuts no door on him", () => {
    const door = world.rooms[KITCHEN].doors[0] as InnDoor
    const inIt = there.find((state) =>
      isInDoorway(door, { ...state, players: [] }, CONFIG),
    )
    expect(inIt).toBeDefined()
  })
})

it("isn't there on days he isn't hired for, nor while the kitchen is shut", () => {
  const isEverThere = (start: GameState) =>
    playUntil(start, MORNING * DAY + comes + 10).some(hereIn)
  expect(isEverThere(early([MORNING + 1]))).toBe(false)
  expect(isEverThere(early([MORNING - 1, MORNING]))).toBe(false)
  expect(isEverThere({ ...early(), kitchen: { opensOn: MORNING + 1 } })).toBe(
    false,
  )
  expect(isEverThere(early())).toBe(true)
})
