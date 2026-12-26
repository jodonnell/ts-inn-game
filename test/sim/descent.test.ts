import { describe, expect, it } from "vitest"
import { buildWorld } from "@/src/sim/buildWorld"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { hasStairs } from "@/src/sim/stairs"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { box, middleOf, type InnPlan, type Place } from "@/src/sim/world"

/*
 * Steps down from the door of a room to its floor, in a made-up inn of one room: see `Descent`.
 */

const TILE = CONFIG.unitsPerTile
const plan: InnPlan = {
  rooms: {
    pit: {
      ...{ at: { x: 0, y: 0 }, width: 12, height: 8 },
      walls: [
        box(0, 0, 12, 1),
        box(0, 7, 12, 1),
        box(0, 1, 1, 6),
        box(11, 1, 1, 6),
      ],
      floors: [{ ...box(1, 1, 10, 6), kind: "cellar" }],
      descent: { landing: box(1, 1, 2, 2), steps: box(3, 1, 4, 2), rise: 2 },
      ...{ furniture: [], windows: [], lamps: [], doors: [], fixtures: [] },
      markers: { top: { x: 2, y: 2 } },
    },
  },
  playerStarts: [{ room: "pit", marker: "top" }],
  desk: { room: "pit", marker: "top" },
  guestRooms: {},
}
const world = buildWorld(plan)
const { landing, steps } = world.rooms.pit.descent!
const top: Place = world.rooms.pit.markers.top
const foot: Place = { x: steps.x + steps.width + TILE, y: top.y }
const start = createGame(world, { seed: 1, players: ["ann"] })

const HELD = { kind: "carried", by: "ann" } as const

/** Where somebody gets to who goes one way for so many steps. */
const goes = (
  from: Place,
  input: Partial<PlayerInput>,
  count = 100,
  change: Partial<GameState> = {},
) => {
  let state: GameState = {
    ...start,
    ...change,
    players: [{ ...start.players[0], place: from }],
  }
  for (let i = 0; i < count; i += 1)
    state = tick(world, state, { ann: { ...NO_INPUT, ...input } })
  return state.players[0].place
}

describe("steps down in a room", () => {
  it("are walked from the landing to the floor, and back", () => {
    expect(goes(top, { moveX: 1 }).x).toBeGreaterThan(steps.x + steps.width)
    expect(goes(foot, { moveX: -1 }).x).toBeLessThan(landing.x + landing.width)
  })

  it("have a rail, which nobody gets over from either side, landing included", () => {
    const { y } = middleOf(steps)
    for (const x of [top.x, middleOf(steps).x]) {
      expect(goes({ x, y }, { moveY: 1 }).y).toBeLessThan(
        steps.y + steps.height,
      )
      const under = { x, y: y + 3 * TILE }
      expect(goes(under, { moveY: -1 }).y).toBeGreaterThan(
        steps.y + steps.height,
      )
    }
    expect(goes({ ...foot, y: y + 3 * TILE }, { moveY: -1 }).y).toBeLessThan(y)
  })

  it.each<[string, Partial<GameState>]>([
    ["a suitcase", { luggage: { "suitcase-1-guest-1": HELD } }],
    ["the cart", { cart: { ...HELD, ahead: { x: -1, y: 0 } } }],
  ])("are slower with %s, and only up", (_, change) => {
    const on = middleOf(steps)
    const pace = (from: Place, moveX: 1 | -1) =>
      Math.abs(goes(from, { moveX }, 1, change).x - from.x)
    const level = pace(foot, 1)
    expect(pace(on, -1)).toBeLessThan(level)
    expect(pace(on, -1)).toBeGreaterThan(0)
    expect(pace(on, 1)).toBe(level)
    expect(pace(top, -1)).toBe(level)
  })

  it("are no way to another floor", () => {
    expect(hasStairs(world)).toBe(false)
  })
})
