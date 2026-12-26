import { afterAll, describe, expect, it } from "vitest"
import { doorCardOf } from "@/src/render/doorCards"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { basinOf } from "@/src/sim/ring"
import { createGame, type GameState, type Ring } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { createStage, standsFor } from "./atWork"
import { shownIn } from "../shared/render/looking"

const { ring: rules, stepsPerSecond } = CONFIG
const [ROOM] = Object.keys(world.guestRooms)
const basin = basinOf(world, ROOM)!
const start = createGame(world, { seed: 1, players: ["ann"] })
const [guest] = start.guests
const RING = "ring in the basin"

/** Somebody who holds E here, while there is a ring in the drain. */
const working = (
  [place]: readonly Place[],
  ring: Partial<Ring> = {},
): GameState => ({
  ...{ ...start, mud: [], mice: {} },
  guests: [
    {
      ...{ ...guest, room: ROOM, plan: "stay" },
      place: world.guestRooms[ROOM].guestDestination,
    },
  ],
  ring: { by: guest.id, since: 0, work: 0, ...ring },
  players: [{ ...start.players[0], place, workIn: 0 }],
})

describe("a ring in a drain", () => {
  const stage = createStage(world)
  afterAll(() => stage.dispose())
  const places = standsFor(world, basin, "ring", working)

  it("is plunged for in the bowl of the basin, over its rim", () => {
    expect(places.length).toBeGreaterThan(1)
    for (const place of places) {
      stage.showAt(working([place]), stepsPerSecond)
      const middle = toSpace(middleOf(basin))
      for (let i = 0; i < 2 * stepsPerSecond; i += 4) {
        stage.showAt(working([place]), 4)
        const cup = stage.spotOf("ann: plunger")
        expect(Math.hypot(cup.x - middle.x, cup.z - middle.z)).toBeLessThan(0.3)
        expect(cup.y).toBeGreaterThan(0.55)
        // Clear of the rail in front of it
        expect(stage.spotOf("ann").x).toBeLessThan(middle.x - 0.35)
      }
    }
  })

  it("is seen over the basin only while it is up, and falls back", () => {
    const [place] = places
    const at = (step: number, up?: number) =>
      stage.showAt(working([place], up === undefined ? {} : { up }), step)
    expect(shownIn(at(0))).not.toContain(RING)
    stage.startOver()
    const heights = [0, rules.upSteps / 2, rules.upSteps / 2 - 1].map(
      (passed) => {
        expect(shownIn(at(passed, 0))).toContain(RING)
        return stage.spotOf(RING).y
      },
    )
    expect(heights[1]).toBeGreaterThan(heights[0] + 0.2)
    expect(heights[1]).toBeGreaterThan(heights[2] + 0.2)
    const { x, z } = stage.spotOf(RING)
    const middle = toSpace(middleOf(basin))
    expect(Math.hypot(x - middle.x, z - middle.z)).toBeLessThan(0.3)
  })

  it("has the card with a plunger hang on the door of its guest", () => {
    const state = working([places[0]])
    expect(doorCardOf(world, state, ROOM)).toBe("toilet is blocked")
    expect(doorCardOf(world, { ...state, ring: null }, ROOM)).toBe(
      "do not disturb",
    )
  })
})
