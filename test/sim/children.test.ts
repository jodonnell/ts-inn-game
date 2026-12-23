import { describe, expect, it } from "vitest"
import { createChildren } from "@/src/sim/children"
import { CONFIG } from "@/src/sim/config"
import { ENDING_PARTS, endingStartOf } from "@/src/sim/ending"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { roomAt } from "@/src/sim/world"

const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const childrenAt = createChildren(innWorld, CONFIG)
const START = endingStartOf("children")
const LONG = CONFIG.ending.steps.children
const all = Array.from({ length: LONG }, (_, i) =>
  childrenAt({ ...game, step: START + i }),
)
const last = all[LONG - 1]

describe("the children at the end of the first day", () => {
  it("are a crowd in their part of it, and nowhere in any other", () => {
    expect(last).toHaveLength(CONFIG.children.count)
    expect(CONFIG.children.count).toBeGreaterThanOrEqual(20)
    for (const part of ENDING_PARTS) {
      if (part === "children") continue
      const state = { ...game, step: endingStartOf(part) }
      expect(childrenAt(state)).toEqual([])
    }
  })

  it("pour in by the front door one after another, and are all in by half of it", () => {
    const counts = all.map((each) => each.length)
    expect(counts[0]).toBeLessThan(3)
    expect(counts[Math.floor(LONG / 2)]).toBe(CONFIG.children.count)
    const inside = insideFrontDoor(innWorld)!
    counts.forEach((count, i) => {
      for (const { place } of all[i].slice(counts[i - 1] ?? 0, count)) {
        expect(place.y).toBeLessThan(inside.y)
        expect(Math.abs(place.x - inside.x)).toBeLessThan(CONFIG.unitsPerTile)
      }
    })
  })

  it("run faster and faster, and never jump from one place to another", () => {
    const [ran] = [all.map(([first]) => first.ran)]
    const { stepsPerSecond, unitsPerTile } = CONFIG
    const bySecond = ran.filter((_, i) => i % stepsPerSecond === 0)
    const gone = bySecond.slice(1).map((far, i) => far - bySecond[i])
    expect(gone).toEqual(gone.toSorted((a, b) => a - b))
    expect(gone.at(-1)).toBeGreaterThan(1.5 * gone[0])
    all.slice(1).forEach((now, i) =>
      all[i].forEach(({ place }, child) => {
        const next = now[child].place
        const far = Math.hypot(next.x - place.x, next.y - place.y)
        expect(far / unitsPerTile).toBeLessThan(1)
      }),
    )
  })

  it("run around everywhere in the lobby, and through nothing that stands there", () => {
    const lobby = innWorld.rooms[roomAt(innWorld, innWorld.desk)]
    const solid = [...lobby.walls, ...lobby.furniture, ...lobby.fixtures]
    // Once they are through the door, which is in a wall
    const door = frontDoorOf(innWorld)!
    const places = all
      .flatMap((each) => each.map(({ place }) => place))
      .filter(({ y }) => y >= door.y)
    for (const { x, y } of places) {
      const hit = solid.find(
        (thing) =>
          x > thing.x &&
          x < thing.x + thing.width &&
          y > thing.y &&
          y < thing.y + thing.height,
      )
      expect(hit).toBeUndefined()
    }
    const [floor] = lobby.floors
    for (const [right, down] of [
      ...([
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const),
    ]) {
      const isIn = places.some(
        ({ x, y }) =>
          x > floor.x + (right * floor.width) / 2 &&
          x < floor.x + ((right + 1) * floor.width) / 2 &&
          y > floor.y + (down * floor.height) / 2 &&
          y < floor.y + ((down + 1) * floor.height) / 2,
      )
      expect(isIn).toBe(true)
    }
  })

  it("are at the same places in every window, also between two steps", () => {
    const other = createChildren(innWorld, CONFIG)
    const state = { ...game, step: START + 50 }
    expect(other(state)).toEqual(childrenAt(state))
    const [between, next] = [other(state, 1), all[51]]
    expect(between[0].ran).toBeCloseTo(next[0].ran)
  })
})
