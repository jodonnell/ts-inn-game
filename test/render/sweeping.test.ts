import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { Box3, Line3, Vector3 } from "three"
import { webShape } from "@/src/render/cobwebs"
import { CONFIG } from "@/src/sim/config"
import type { Web } from "@/src/sim/disrepair"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { createStage, standsFor, watch } from "./atWork"
import { shownIn } from "./looking"

const { stepsPerSecond, unitsPerTile } = CONFIG
const game = createGame(world, { seed: 1, players: ["ann", "bob"] })
/** Every bed is made, and nothing lies about: that comes first. */
const start: GameState = {
  ...game,
  fixtures: Object.fromEntries(
    Object.keys(game.fixtures).map((id) => [id, { done: true, work: 0 }]),
  ),
  litter: Object.fromEntries(
    Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
  ),
}
const { webs: all, boards } = dusted(world)
/** How far its tufts go from the middle of a duster, in tiles. */
const DUSTER = 0.15

/** People who hold E at these places, with only this cobweb left in the inn. */
const working = ({ id }: Web, places: readonly Place[]): GameState => {
  const { [id]: _, ...webs } = all
  void _
  return {
    ...{ ...start, webs, boards, mud: [], guests: [] },
    players: places.map((place, i) => ({
      ...start.players[i],
      place,
      workIn: 0,
    })),
  }
}

/** Of all places to sweep it from, the nearest one and the furthest. */
const standsBy = (web: Web): Place[] => {
  const far = ({ x, y }: Place) => Math.hypot(x - web.on.x, y - web.on.y)
  const places = standsFor(world, web, "web", (at) => working(web, at))
  const sorted = places.toSorted((one, other) => far(one) - far(other))
  return [sorted[0], sorted[sorted.length - 1]]
}

const webs = Object.entries(world.rooms).flatMap(([room, map]) =>
  (map.webs ?? []).map((web) => ({ room, map, web, name: web.id })),
)

describe("someone who sweeps away a cobweb", () => {
  const stage = createStage(world)
  beforeEach(() => stage.startOver())
  afterAll(() => stage.dispose())
  const { showAt, spotOf, handsOf } = stage

  it.each(webs)("reaches it with both hands on a duster: $name", (each) => {
    const { map, web } = each
    const box = new Box3().setFromBufferAttribute(
      webShape(map, web, CONFIG).attributes.position as never,
    )
    for (const place of standsBy(web)) {
      const state = working(web, [place])
      const at = JSON.stringify(place)
      showAt(state, stepsPerSecond)
      const spots: Vector3[] = []
      watch(stage, state, stepsPerSecond, () => {
        const foot = spotOf("ann: duster")
        const duster = showAt(state, 0).getObjectByName("ann: duster")!
        const [handle] = duster.children
        const line = new Line3(foot, handle.localToWorld(new Vector3(0, 1, 0)))
        for (const hand of handsOf("ann")) {
          const near = line.closestPointToPoint(hand, true, new Vector3())
          expect(hand.distanceTo(near), at).toBeLessThan(0.03)
        }
        spots.push(foot)
      })
      // Round and round, through the web and never far from it
      const off = spots.map((spot) => box.distanceToPoint(spot))
      expect(Math.min(...off), at).toBeLessThan(DUSTER)
      expect(Math.max(...off), at).toBeLessThan(2 * DUSTER)
      const moved = new Box3().setFromPoints(spots).getSize(new Vector3())
      expect(moved.length(), at).toBeGreaterThan(0.15)
      const names = shownIn(showAt(state, 0))
      expect(names).toContain("ann: duster")
      expect(names).not.toContain("ann: mop")
    }
  })

  it("steps up to one that is far off and back again, without a jump", () => {
    const { web } = webs.find(({ web }) => web.kind === "corner")!
    const [, far] = standsBy(web)
    const state = working(web, [far])
    const [ann] = state.players
    const resting = { ...state, players: [{ ...ann, workIn: undefined }] }
    const most = (2 * CONFIG.playerSpeed) / unitsPerTile
    showAt(resting, stepsPerSecond)
    let last = spotOf("ann")
    for (const each of [state, resting])
      for (let i = 0; i < stepsPerSecond; i += 1) {
        showAt(each, 1)
        const now = spotOf("ann")
        expect(now.distanceTo(last)).toBeLessThan(most)
        last = now
      }
    expect(last.x).toBeCloseTo(far.x / unitsPerTile, 5)
    expect(last.z).toBeCloseTo(far.y / unitsPerTile, 5)
  })

  it("holds still with reduced motion", () => {
    const { web } = webs[0]
    const state = working(web, [standsBy(web)[0]])
    showAt(state, stepsPerSecond, true)
    const before = spotOf("ann: duster")
    showAt(state, stepsPerSecond / 4, true)
    expect(spotOf("ann: duster").distanceTo(before)).toBeLessThan(1e-6)
  })
})
