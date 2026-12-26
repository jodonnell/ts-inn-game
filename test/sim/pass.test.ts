import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { lyingAt } from "@/src/sim/loose"
import { freeOnPass, isOnPass, passOf, placesOnPass } from "@/src/sim/pass"
import { isInReach } from "@/src/sim/reach"
import type { GameState } from "@/src/sim/state"
import { innWorld as world } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import { isOverlapping, middleOf } from "@/src/sim/world"
import { inKitchen, KITCHEN, by } from "./breakfastTime"

/* The counter in the kitchen that breakfasts are set down on, ready to be carried up. */

const { traySize } = CONFIG.breakfast
const pass = passOf(world)!
const room = world.rooms[KITCHEN]
const spots = placesOnPass(world, CONFIG).map((place) => ({
  ...lyingAt(place, traySize),
  ...traySize,
}))

describe("the pass", () => {
  it("has room for a few trays, side by side", () => {
    for (const [i, spot] of spots.entries()) {
      expect(isOnPass(world, spot, CONFIG)).toBe(true)
      expect(spot.x).toBeGreaterThanOrEqual(pass.x)
      expect(spot.x + spot.width).toBeLessThanOrEqual(pass.x + pass.width)
      for (const other of spots.slice(i + 1))
        expect(isOverlapping(spot, other)).toBe(false)
    }
  })

  it("has them where somebody in front of it reaches each", () => {
    for (const spot of spots) {
      const { x } = middleOf(spot)
      const place = { x, y: pass.y - CONFIG.playerHalfSize - 1 }
      expect(isStuck(place, room, CONFIG)).toBe(false)
      expect(isInReach(place, spot, CONFIG)).toBe(true)
    }
  })

  it("says which spot is free, until none is", () => {
    let trays: GameState["trays"] = {}
    for (const [i, { x, y }] of spots.entries()) {
      const free = freeOnPass(world, { trays }, CONFIG)
      expect(free).toMatchObject({ x, y })
      trays = { ...trays, [`tray ${i}`]: free! }
    }
    expect(freeOnPass(world, { trays }, CONFIG)).toBeUndefined()
    const { "tray 1": _, ...others } = trays
    void _
    const { x, y } = spots[1]
    expect(freeOnPass(world, { trays: others }, CONFIG)).toMatchObject({ x, y })
  })

  it("isn't where a tray lies on the floor", () => {
    const { x, y } = by("sink")
    expect(isOnPass(world, { kind: "floor", x, y }, CONFIG)).toBe(false)
    expect(isOnPass(world, { kind: "carried", by: "ann" }, CONFIG)).toBe(false)
  })

  it("has nobody stuck in it or in the stool who stood there in an older save", () => {
    for (const kind of ["board", "stool", "pass"] as const) {
      const piece = room.furniture.find((each) => each.kind === kind)!
      const state = inKitchen({ ann: middleOf(piece) })
      const read = readSave(writeSave(state))
      const place = read.ok && read.state.players[0].place
      expect(place && isStuck(place, room, CONFIG), kind).toBe(false)
    }
  })
})
