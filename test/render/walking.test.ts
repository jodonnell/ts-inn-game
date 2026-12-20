import { describe, expect, it, vi } from "vitest"
import { toScreen } from "@/src/render/camera"
import { placeBetween } from "@/src/render/smoothing"
import { toSpace } from "@/src/render/space"
import { viewFrom } from "@/src/render/view"
import {
  createControls,
  type Action,
  type InputDevice,
} from "@/src/session/controls"
import type { PlayerInput } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"

vi.mock("@/src/sim/rooms", () => import("../sim/hallwayStart"))

/*
 * From the controls, through the rules, to the screen. Player b does nothing.
 */

const window = { width: 1280, height: 720 }

const holding = (...actions: Action[]): PlayerInput => {
  const device: InputDevice = {
    held: () => new Set(actions),
    takePressed: () => actions,
    release: () => {},
    dispose: () => {},
  }
  return createControls([device]).takeInput(null)
}

const newGame = () => createGame(innWorld, { seed: 1, players: ["a", "b"] })

const placeOf = (state: GameState, id: string) =>
  state.players.find((player) => player.id === id)!.place

const drawn = (before: GameState, now: GameState, id: string, alpha: number) =>
  placeBetween(placeOf(before, id), placeOf(now, id), alpha)

describe("walking on the screen", () => {
  it.each<[Action, number, number]>([
    ["up", 0, -1],
    ["down", 0, 1],
    ["left", -1, 0],
    ["right", 1, 0],
  ])("goes %s", (action, x, y) => {
    const before = newGame()
    const now = tick(innWorld, before, { a: holding(action) })
    // Through a camera that stays put, so only the player moves.
    const view = viewFrom(innWorld, placeOf(before, "a"), window)
    const seen = (place: Place) => toScreen(view, toSpace(place))
    const from = seen(placeOf(before, "a"))
    const to = seen(placeOf(now, "a"))

    expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThan(1)
    expect(Math.sign(Math.round(to.x - from.x))).toBe(x)
    expect(Math.sign(Math.round(to.y - from.y))).toBe(y)
  })

  it("cuts to the new room for whoever goes through a door", () => {
    const before = newGame()
    const now = tick(innWorld, before, { a: holding("interact") })
    expect(roomAt(innWorld, placeOf(now, "a"))).toBe("room-1")
    expect(roomAt(innWorld, placeOf(now, "b"))).toBe("hallway")

    const viewOf = (id: string, alpha: number) =>
      viewFrom(innWorld, drawn(before, now, id, alpha), window)
    for (const alpha of [0, 0.5, 1]) {
      expect(viewOf("a", alpha)).toEqual(
        viewFrom(innWorld, placeOf(now, "a"), window),
      )
      expect(viewOf("b", alpha)).toEqual(
        viewFrom(innWorld, placeOf(before, "b"), window),
      )
    }
  })
})
