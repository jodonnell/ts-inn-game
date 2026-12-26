import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { Line3, Vector3 } from "three"
import { areaOf } from "@/src/render/areas"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import type { Junk, Place } from "@/src/sim/world"
import { createStage, standsFor, watch } from "./atWork"

/*
 * How players break up junk: with a sledgehammer, whose blows land as it shakes.
 */

const all = world.rooms[world.cellar!].junk!
const start = createGame(world, { seed: 1, players: ["ann"] })

/** Somebody who holds E at this place, with only this piece left. */
const working = (
  { id }: Junk,
  [place]: readonly Place[],
  isAtWork = true,
): GameState => ({
  ...{ ...start, mud: [], guests: [], webs: {}, boards: {} },
  junk: Object.fromEntries(
    all.filter((piece) => piece.id !== id).map((piece) => [piece.id, "gone"]),
  ),
  players: [{ ...start.players[0], place, ...(isAtWork && { workIn: 0 }) }],
})
const KINDS = ["chair", "wardrobe", "bedframe"] as const

describe("someone who breaks up junk", () => {
  const stage = createStage(world)
  beforeEach(() => stage.startOver())
  afterAll(() => stage.dispose())
  const { showAt, spotOf, handsOf, headOf } = stage

  it.each(KINDS)("swings a sledgehammer at it: %s", (kind) => {
    const piece = all.find((each) => each.kind === kind)!
    const { x, z, width, depth } = areaOf(piece, CONFIG)
    const places = standsFor(world, piece, "junk", (at) => working(piece, at))
    for (const at of [0, 0.35, 0.7]) {
      const place = places[Math.floor(at * places.length)]
      const state = working(piece, [place])
      stage.startOver()
      let step = CONFIG.stepsPerSecond
      const heads: { head: Vector3; isBlow: boolean }[] = []
      watch(stage, state, 2 * CONFIG.cellar.hitEvery, () => {
        step += 1
        const head = spotOf("ann: sledge")
        const sledge = showAt(state, 0).getObjectByName("ann: sledge")!
        const [handle] = sledge.children
        const line = new Line3(head, handle.localToWorld(new Vector3(0, 1, 0)))
        // Both hands have it, and it never goes through their head.
        for (const hand of handsOf("ann"))
          expect(
            hand.distanceTo(
              line.closestPointToPoint(hand, true, new Vector3()),
            ),
          ).toBeLessThan(0.05)
        expect(head.distanceTo(headOf("ann"))).toBeGreaterThan(0.4)
        heads.push({ head, isBlow: step % CONFIG.cellar.hitEvery === 0 })
      })
      const blows = heads.filter(({ isBlow }) => isBlow)
      expect(blows).toHaveLength(2)
      for (const { head } of blows) {
        const off = Math.hypot(
          Math.max(x - head.x, 0, head.x - x - width),
          Math.max(z - head.z, 0, head.z - z - depth),
        )
        expect(off, JSON.stringify(place)).toBeLessThan(0.1)
      }
      const highest = Math.max(...heads.map(({ head }) => head.y))
      expect(highest - blows[0].head.y).toBeGreaterThan(0.4)
    }
  })

  it("holds still with reduced motion", () => {
    const [piece] = all
    const [place] = standsFor(world, piece, "junk", (at) => working(piece, at))
    const state = working(piece, [place])
    // The first pictures have them where they were.
    for (const steps of [0, 40, 20]) showAt(state, steps, true)
    const before = spotOf("ann: sledge")
    showAt(state, 5, true)
    expect(spotOf("ann: sledge").distanceTo(before)).toBeLessThan(1e-6)
  })
})
