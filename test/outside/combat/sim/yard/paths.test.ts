import { expect, it } from "vitest"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import {
  along,
  farBetween,
  slide,
} from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { wayRound } from "@/src/outside/combat/sim/yard/paths"
import { EMPTY, TILE } from "./play"

const { radius, speed } = YARD.fighter
const box = (x: number, y: number, width: number, height: number) => ({
  ...{ x: x * TILE, y: y * TILE, kind: "crates" as const },
  ...{ width: width * TILE, height: height * TILE },
})
/** A room with thin walls and a doorway in the south, for which one has to go round. */
const ROOM: Arena = {
  ...EMPTY,
  things: [
    ...[box(10, 5, 9, 0.5), box(10, 5, 0.5, 8), box(18.5, 5, 0.5, 8)],
    ...[box(10, 12.5, 4, 0.5), box(15, 12.5, 4, 0.5)],
  ],
}

it("finds the way out of every corner of a room with thin walls", () => {
  const goals = [
    { x: 4.5, y: 15.5 },
    { x: 24.5, y: 8.5 },
  ]
  const corners = [
    ...[
      { x: 10.82, y: 12.18 },
      { x: 18.18, y: 12.18 },
    ],
    ...[
      { x: 10.82, y: 5.82 },
      { x: 18.18, y: 5.82 },
    ],
  ]
  for (const goal of goals)
    for (const corner of corners) {
      const to = { x: goal.x * TILE, y: goal.y * TILE }
      let at = {
        x: Math.round(corner.x * TILE),
        y: Math.round(corner.y * TILE),
      }
      for (let i = 0; i < 200 && farBetween(at, to) > speed; i += 1) {
        const way = wayRound(ROOM, at, to, radius)
        at = { ...at, ...slide(ROOM, at, along(way, speed), radius) }
      }
      expect(farBetween(at, to), JSON.stringify({ corner, goal })).toBeLessThan(
        TILE,
      )
    }
})
