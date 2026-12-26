import { Box3, Vector3 } from "three"
import { afterAll, describe, expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Walker } from "@/src/sim/state"
import { closetOf, hallwayOf, spotOfWasher } from "@/src/sim/washer"
import { middleOf, type Place } from "@/src/sim/world"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const HALLWAY = middleOf(innWorld.rooms[hallwayOf(innWorld)!].floors[0])
const CLOSET = innWorld.rooms[closetOf(innWorld)!].markers.entrance
const HOME = spotOfWasher(innWorld)!
const game = createGame(innWorld, { seed: 1, players: ["ann"] })

const walkerAt = (place: Place, change: Partial<Walker> = {}): Walker => ({
  ...{ place, random: 1, began: 0, does: "walks", since: 0 },
  ...change,
})
const from = (place: Place, walker?: Walker, step = 100): GameState => ({
  ...{ ...game, step, players: [{ id: "ann", place }] },
  ...(walker && { walker }),
})
const show = (current: GameState, previous = current, isCalm = false) => {
  inn.show({ previous, current, alpha: 0.5 }, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const boxOf = (name: string) =>
  new Box3().setFromObject(inn.scene.getObjectByName(name)!)
const middle = () => boxOf("washer").getCenter(new Vector3())

describe("the washer as it is drawn", () => {
  it("stands in the closet, and without a cord to see", () => {
    const shown = show(from(CLOSET))
    expect(shown).toContain("washer")
    expect(shown).not.toContain("washer cord")
    const { x, z } = toSpace(HOME)
    expect(middle().x).toBeCloseTo(x, 1)
    expect(Math.abs(middle().z - z)).toBeLessThan(0.2)
    expect(show(from(HALLWAY))).not.toContain("washer")
  })

  it("is where it walks, between two states, and no longer in the closet", () => {
    const to = { x: HALLWAY.x + CONFIG.unitsPerTile, y: HALLWAY.y }
    const shown = show(
      from(HALLWAY, walkerAt(to)),
      from(HALLWAY, walkerAt(HALLWAY), 99),
    )
    expect(shown).toContain("washer")
    expect(middle().x).toBeCloseTo(toSpace(HALLWAY).x + 0.5, 1)
    expect(show(from(CLOSET, walkerAt(HALLWAY)))).not.toContain("washer")
  })

  it("shakes while it runs, but not with reduced motion, nor once it is off", () => {
    const seenIn = (does: Walker["does"], isCalm = false) => {
      const steps = [100, 101, 102, 103, 104]
      const places = steps.map((step) => {
        show(
          from(HALLWAY, walkerAt(HALLWAY, { does }), step),
          undefined,
          isCalm,
        )
        const { min, max } = boxOf("washer")
        return [...min.toArray(), ...max.toArray()]
          .map((each) => each.toFixed(3))
          .join()
      })
      return new Set(places).size
    }
    for (const does of ["shakes", "walks", "bangs", "held"] as const) {
      expect(seenIn(does)).toBeGreaterThan(2)
      expect(seenIn(does, true)).toBe(1)
    }
    expect(seenIn("off")).toBe(1)
  })

  it("has a cord along the floor to the closet, until its plug is out", () => {
    const reaches = (walker: Walker, player = HALLWAY) => {
      show(from(player, walker))
      return boxOf("washer cord")
    }
    const far = { x: HALLWAY.x - 5 * CONFIG.unitsPerTile, y: HALLWAY.y }
    const door = innWorld.rooms[closetOf(innWorld)!].doors[0]
    const { x: doorX } = toSpace(middleOf(door.doorway!))
    const plugged = reaches(walkerAt(far))
    expect(plugged.max.x).toBeCloseTo(doorX, 0)
    expect(plugged.min.x).toBeLessThan(toSpace(far).x + 0.6)
    const off = reaches(walkerAt(far, { does: "off" }))
    expect(off.max.x).toBeLessThan(toSpace(far).x + 2)
    // To the hand of who has it
    const beside = { x: far.x + 1.4 * CONFIG.unitsPerTile, y: far.y }
    const led = reaches(walkerAt(far, { does: "off", by: "ann" }), beside)
    expect(led.max.x).toBeCloseTo(toSpace(beside).x, 0)
    expect(led.max.y).toBeGreaterThan(0.3)
  })
})
