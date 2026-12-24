import { describe, expect, it } from "vitest"
import { childrenAt, hallwayFlungAt } from "@/src/sim/children"
import { CONFIG } from "@/src/sim/config"
import { ENDING_PARTS } from "@/src/sim/ending"
import { watchedAt } from "@/src/sim/lookingOut"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { insideFrontDoor } from "@/src/sim/ways"
import { findRoom, roomAt, type Place } from "@/src/sim/world"
import { SERVED, startOf } from "../ending"

const game = {
  ...createGame(innWorld, { seed: 1, players: ["ann"] }),
  // Nobody whose door the picture would stop at
  guests: [],
  visit: SERVED.visit,
}
const START = startOf("children")
const LONG = CONFIG.ending.steps.children
const LOBBY = roomAt(innWorld, innWorld.desk)
const all = Array.from({ length: LONG }, (_, i) =>
  childrenAt(innWorld, { ...game, step: START + i }, 0, CONFIG),
)
const last = all[LONG - 1]

describe("the children at the end of the first day", () => {
  it("are a crowd in their part of it, and nowhere in any other", () => {
    expect(last).toHaveLength(CONFIG.children.count)
    expect(CONFIG.children.count).toBeGreaterThanOrEqual(20)
    for (const part of ENDING_PARTS) {
      if (part === "children") continue
      const state = { ...game, step: startOf(part) }
      expect(childrenAt(innWorld, state, 0, CONFIG)).toEqual([])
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

  it("run faster and faster up to their fastest, and never jump from one place to another", () => {
    const [ran] = [all.map(([first]) => first.ran)]
    const { stepsPerSecond, unitsPerTile } = CONFIG
    const bySecond = ran.filter((_, i) => i % stepsPerSecond === 0)
    const gone = bySecond.slice(1).map((far, i) => far - bySecond[i])
    gone
      .slice(1)
      .forEach((far, i) => expect(far).toBeGreaterThan(gone[i] - 0.001))
    for (const far of gone)
      expect(far).toBeLessThanOrEqual(CONFIG.children.most + 0.001)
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
    const lobby = innWorld.rooms[LOBBY]
    const solid = [lobby, innWorld.rooms.hallway].flatMap(
      ({ walls, furniture, fixtures }) => [...walls, ...furniture, ...fixtures],
    )
    // Once they are through a door, which is in a wall
    const isInDoorway = ({ x, y }: Place) =>
      lobby.doors.some(({ doorway: way }) => {
        if (!way) return false
        const [right, down] = [x - way.x, y - way.y]
        const { width, height } = way
        const deep = CONFIG.unitsPerTile
        return way.width < way.height
          ? down >= 0 && down <= height && Math.abs(right) <= deep + width
          : right >= 0 && right <= width && down >= -deep && down <= height
      })
    const places = all
      .flatMap((each) => each.map(({ place }) => place))
      .filter((place) => !isInDoorway(place))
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

  it("run on down the hallway to its far end, while others stay in the lobby", () => {
    const { stepsPerSecond } = CONFIG
    const inHallway = all.map(
      (each) =>
        each.filter(({ place }) => findRoom(innWorld, place) === "hallway")
          .length,
    )
    const first = inHallway.findIndex((count) => count > 0)
    expect(first).toBeGreaterThan(0)
    // The door has opened before the first of them is in it.
    expect(hallwayFlungAt(innWorld, CONFIG)).toBeLessThan(
      first / stepsPerSecond,
    )
    expect(inHallway.at(-1)).toBeGreaterThan(CONFIG.children.count / 2)
    expect(inHallway.at(-1)).toBeLessThan(CONFIG.children.count)
    const [floor] = innWorld.rooms.hallway.floors
    const farEnd = floor.x + floor.width / 4
    // Some of them have turned round there at any moment, and are on their way back.
    const atEnd = all
      .slice(-2 * stepsPerSecond)
      .map((each) => each.filter(({ place }) => place.x < farEnd).length)
    const sum = atEnd.reduce((one, other) => one + other)
    expect(sum / atEnd.length).toBeGreaterThan(8)
    // They are all over what the picture shows of it by then, and not in a heap.
    const middle = floor.x + 0.2 * floor.width
    const beyond = last.filter(
      ({ place }) => place.x > middle && place.x < floor.x + 0.45 * floor.width,
    )
    expect(beyond.length).toBeGreaterThan(8)
  })

  it("are looked at in the lobby, and then followed down the hallway", () => {
    const seen = all.map((_, i) =>
      watchedAt(innWorld, { ...game, step: START + i }, 0, false, CONFIG),
    )
    const from = seen.findIndex((place) => place !== null)
    // First one sees them run out by the door.
    expect(from / CONFIG.stepsPerSecond).toBeGreaterThan(
      hallwayFlungAt(innWorld, CONFIG),
    )
    const followed = seen.slice(from).map((place) => place!)
    for (const place of followed)
      expect(roomAt(innWorld, place)).toBe("hallway")
    followed
      .slice(1)
      .forEach(({ x }, i) => expect(x).toBeLessThanOrEqual(followed[i].x))
    const inView = (i: number) =>
      all[i].filter(
        ({ place }) =>
          findRoom(innWorld, place) === "hallway" &&
          Math.abs(place.x - seen[i]!.x) < 9 * CONFIG.unitsPerTile,
      ).length
    expect(inView(LONG - 1)).toBeGreaterThan(CONFIG.children.count / 3)
    // With reduced motion the picture stands still there.
    const still = all
      .map((_, i) =>
        watchedAt(innWorld, { ...game, step: START + i }, 0, true, CONFIG),
      )
      .filter((place) => place !== null)
    expect(new Set(still.map(({ x }) => x)).size).toBe(1)
    const after = { ...game, step: startOf("black") }
    expect(watchedAt(innWorld, after, 0, false, CONFIG)).toBeNull()
  })

  it("swerve round people, and run through nobody", () => {
    const { unitsPerTile } = CONFIG
    const [guest] = createGame(innWorld, { seed: 1, players: ["ann"] }).guests
    // Right in the way of one in each of the two rooms
    const spots = ["lobby", "hallway"].map((room) => {
      const way = all.flatMap((each) =>
        each.filter(({ place }) => findRoom(innWorld, place) === room),
      )
      const { x, y } = way[Math.floor(way.length / 2)].place
      return { x: Math.round(x), y: Math.round(y) }
    })
    const state = {
      ...game,
      players: [{ ...game.players[0], place: spots[0] }],
      guests: [{ ...guest, place: spots[1] }],
    }
    for (let i = 0; i < LONG; i += 1) {
      const now = childrenAt(innWorld, { ...state, step: START + i }, 0, CONFIG)
      for (const { place } of now)
        for (const spot of spots)
          expect(
            Math.hypot(place.x - spot.x, place.y - spot.y) / unitsPerTile,
          ).toBeGreaterThan(0.45)
    }
  })

  it("are at the same places in every window, also between two steps", () => {
    const state = { ...game, step: START + 50 }
    const [between] = childrenAt(innWorld, state, 1, CONFIG)
    expect(between.ran).toBeCloseTo(all[51][0].ran)
  })
})
