import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { Line3, Vector3 } from "three"
import { areaOf } from "@/src/render/areas"
import { CONFIG } from "@/src/sim/config"
import { isBroken, type LooseBoard } from "@/src/sim/disrepair"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import type { Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { createStage, standsFor, watch } from "./atWork"
import { shownIn } from "./looking"

const { stepsPerSecond, unitsPerTile } = CONFIG
const start = createGame(world, { seed: 1, players: ["ann", "bob"] })
const { webs, boards: all } = dusted(world)

/** People who hold E at these places, with only this board left to repair. */
const working = (
  { id }: LooseBoard,
  places: readonly Place[],
  isAtWork = true,
): GameState => {
  const { [id]: _, ...boards } = all
  void _
  return {
    ...{ ...start, webs, boards, mud: [], guests: [] },
    players: places.map((place, i) => ({
      ...{ ...start.players[i], place },
      ...(isAtWork && { workIn: 0 }),
    })),
  }
}
/** Some of the places to repair it from, all around it. */
const standsBy = (board: LooseBoard): Place[] => {
  const places = standsFor(world, board, "board", (at) => working(board, at))
  const count = 4
  return Array.from(
    { length: count },
    (_, i) => places[Math.floor((i * (places.length - 1)) / (count - 1))],
  )
}

const boards = Object.values(world.rooms).flatMap((room) =>
  (room.boards ?? [])
    .filter(isBroken)
    .map((board) => ({ board, name: board.id })),
)

describe("someone who repairs a floorboard", () => {
  const stage = createStage(world)
  beforeEach(() => stage.startOver())
  afterAll(() => stage.dispose())
  const { showAt, spotOf, handsOf, headOf } = stage

  it("has room for the two who help each other", () => {
    for (const { board } of boards) {
      const [place] = standsBy(board)
      watch(stage, working(board, [place, place]), stepsPerSecond, () => {})
      expect(spotOf("ann").distanceTo(spotOf("bob")), board.id).toBeGreaterThan(
        0.45,
      )
    }
  })

  it.each(boards)("hammers on it, on their knees: $name", ({ board }) => {
    const { x, z, width, depth } = areaOf(board, CONFIG)
    /** How far a spot is from the board, seen from above. */
    const offOf = (spot: Vector3) =>
      Math.hypot(
        Math.max(x - spot.x, 0, spot.x - x - width),
        Math.max(z - spot.z, 0, spot.z - z - depth),
      )
    for (const place of standsBy(board)) {
      const state = working(board, [place])
      const at = JSON.stringify(place)
      const resting = working(board, [place], false)
      watch(stage, resting, 2 * stepsPerSecond, () => {})
      const tall = headOf("ann").y
      const heads: Vector3[] = []
      watch(stage, state, stepsPerSecond, () => {
        const head = spotOf("ann: hammer")
        const hammer = showAt(state, 0).getObjectByName("ann: hammer")!
        const [handle] = hammer.children
        const line = new Line3(head, handle.localToWorld(new Vector3(0, 1, 0)))
        const near = handsOf("ann").map((hand) =>
          hand.distanceTo(line.closestPointToPoint(hand, true, new Vector3())),
        )
        // Only one hand has it.
        expect(Math.min(...near), at).toBeLessThan(0.03)
        expect(head.y, at).toBeGreaterThan(0)
        expect(headOf("ann").y, at).toBeLessThan(tall - 0.2)
        expect(head.distanceTo(headOf("ann")), at).toBeGreaterThan(0.33)
        heads.push(head)
      })
      const heights = heads.map(({ y }) => y)
      const lowest = heads[heights.indexOf(Math.min(...heights))]
      expect(lowest.y, at).toBeLessThan(0.12)
      expect(offOf(lowest), at).toBeLessThan(0.05)
      expect(Math.max(...heights) - lowest.y, at).toBeGreaterThan(0.35)
      const { x: east, z: south } = spotOf("ann")
      const spot = { x: east * unitsPerTile, y: south * unitsPerTile }
      expect(isStuckIn(world, state.doors, spot, CONFIG), at).toBe(false)
      expect(shownIn(showAt(state, 0))).not.toContain("ann: mop")
    }
  })

  it("holds still with reduced motion", () => {
    const [{ board }] = boards
    const state = working(board, [standsBy(board)[0]])
    // The first picture has them where they were.
    showAt(state, 0, true)
    showAt(state, 2 * stepsPerSecond, true)
    showAt(state, stepsPerSecond, true)
    const before = spotOf("ann: hammer")
    showAt(state, stepsPerSecond / 4, true)
    expect(spotOf("ann: hammer").distanceTo(before)).toBeLessThan(1e-6)
  })
})
