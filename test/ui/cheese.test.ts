import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { hudOf } from "@/src/ui/hud"
import type { GameState } from "@/src/sim/state"
import { by, EATER } from "../sim/breakfastTime"
import { eating, order, theMorning } from "../sim/cheeseNight"
import { withGuest } from "../sim/states"

/*
 * What the screen says of who eats in the kitchen at night, and of what is left then: see
 * cheese.ts in src/sim.
 */

const hudFor = (state: GameState) =>
  hudOf(world, { previous: state, current: state, alpha: 0 }, "ann", CONFIG)!

it("tells who can't see it that somebody is in the kitchen", () => {
  const from = (place: { x: number; y: number }) =>
    hudFor(eating(5, {}, { ann: place })).isEatenInKitchen
  expect(from(world.desk)).toBe(true)
  expect(from(by("sink"))).toBe(false)
})

it("says what is left for breakfast, to who sees the orders", () => {
  const left = { toast: 1, eggs: 0 }
  const morning = (players: Parameters<typeof theMorning>[1]): GameState => {
    const state = withGuest(theMorning({}, players), EATER, order("eggs"))
    return { ...state, kitchen: { ...state.kitchen!, left } }
  }
  const atDesk = morning({ players: { ann: world.desk } })
  expect(hudFor(atDesk).foodLeft).toEqual(left)
  const { left: _, ...enough } = atDesk.kitchen!
  void _
  expect(hudFor({ ...atDesk, kitchen: enough }).foodLeft).toBeNull()

  const atCooker = hudFor(morning({ players: { ann: by("cooker") } }))
  expect(atCooker.tap).toEqual({ kind: "outOfFood", course: "eggs" })
  expect(atCooker.marks).toMatchObject([{ kind: "cooker" }])
})
