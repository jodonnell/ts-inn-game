import { afterAll, describe, expect, it } from "vitest"
import { Line3, Vector3 } from "three"
import { toSpace } from "@/src/render/space"
import { HEAD } from "@/src/render/stance"
import { stoveDoorOf } from "@/src/render/stove"
import { CONFIG } from "@/src/sim/config"
import { stoveIn } from "@/src/sim/fire"
import { createGame, type GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { createStage, depthsIn, standsFor, watch } from "./atWork"
import { seenAt, shownIn } from "./looking"

const { stepsPerSecond, unitsPerTile } = CONFIG
/** What one person takes for it. */
const STEPS = CONFIG.fire.workSteps
const start = createGame(world, { seed: 1, players: ["ann", "bob"] })
const box = stoveIn(world.rooms.lobby)!
const west = box.x / unitsPerTile
const north = box.y / unitsPerTile
const east = west + box.width / unitsPerTile
const south = north + box.height / unitsPerTile
const door = stoveDoorOf({
  ...{ x: west, z: north, width: east - west, depth: south - north },
})

/** How far up the door is open. */
const OPENING = { bottom: 0.3, top: 0.62 }

/** People who hold E at these places, while the fire is low. */
const working = (places: readonly Place[]): GameState => ({
  ...{ ...start, mud: [], guests: [] },
  fire: { fed: CONFIG.startMinute - CONFIG.fire.lasts, work: 0 },
  players: places.map((place, i) => ({
    ...start.players[i],
    place,
    workIn: 0,
  })),
})
const resting = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((each) => ({ ...each, workIn: undefined })),
})
const places = standsFor(world, box, "fire", working)

describe("someone who sees to the fire", () => {
  const stage = createStage(world)
  afterAll(() => stage.dispose())
  const { showAt, spotOf, handsOf, headOf } = stage
  /** What is in someone's hands: from the end of it that is at work to the other. */
  const heldBy = (state: GameState, id: string) => {
    const scene = showAt(state, 0)
    const kinds = shownIn(scene)
      .filter((name) => name.startsWith(`${id}: `))
      .map((name) => name.slice(id.length + 2))
    expect(kinds).toHaveLength(1)
    const [kind] = kinds
    const [handle] = scene.getObjectByName(`${id}: ${kind}`)!.children
    const end = handle.localToWorld(new Vector3(0, 1, 0))
    return { kind, line: new Line3(spotOf(`${id}: ${kind}`), end) }
  }

  it("puts in a log and stirs with a poker in one go, from anywhere at the stove", () => {
    expect(places.length).toBeGreaterThan(5)
    for (const place of places) {
      const state = working([place])
      const at = JSON.stringify(place)
      const seen = new Set<string>()
      const depths: Record<string, number[]> = { log: [], poker: [] }
      watch(stage, state, STEPS, () => {
        const { kind, line } = heldBy(state, "ann")
        depths[kind].push(door.z - line.start.z)
        const left = Math.hypot(line.end.x - door.x, line.end.z - door.z)
        // Until a log is let go of, by the end that is still out of the stove
        if (kind === "poker" || left > 0.53) {
          const off = handsOf("ann").map((hand) =>
            line
              .closestPointToPoint(hand, true, new Vector3())
              .distanceTo(hand),
          )
          expect(Math.min(...off), at).toBeLessThan(0.03)
        }
        // It goes in by the door, and not out through the side.
        if (line.start.z < door.z) {
          expect(Math.abs(line.start.x - door.x), at).toBeLessThan(0.3)
        }
        for (let share = 0; share <= 1; share += 0.02) {
          const { x, y, z } = line.at(share, new Vector3())
          // Past the rail and the iron around the door, which stand out so far
          if (z < door.z - 0.01 || z > door.z + 0.08) continue
          expect(Math.abs(x - door.x), at).toBeLessThan(0.2)
          expect(y, `${kind} ${at}`).toBeGreaterThan(OPENING.bottom)
          expect(y, `${kind} ${at}`).toBeLessThan(OPENING.top)
        }
        if (seen.has(kind)) return
        const scene = showAt(state, 0)
        const isSeen = [0.2, 0.4, 0.6].some((share) => {
          const name = seenAt(scene, line.at(share, new Vector3()))
          return name === "handle"
        })
        if (isSeen) seen.add(kind)
      })
      for (const kind of ["log", "poker"]) {
        // Out before the stove, and then well inside
        expect(Math.min(...depths[kind]), `${kind} ${at}`).toBeLessThan(0)
        expect(Math.max(...depths[kind]), `${kind} ${at}`).toBeGreaterThan(0.04)
        expect(seen, at).toContain(kind)
      }
    }
  })

  const by = { kind: "carried", by: "ann" } as const
  const key = Object.keys(start.keys)[0]
  const keys = { ...start.keys, [key]: { kind: "player", id: "ann" } as const }
  const bags = { "bag-a": by }
  it.each([
    ["a key", { keys }],
    ["a bag", { bags }],
    ["a key and a bag", { keys, bags }],
  ])("works with one hand and holds up %s in the other", (_, laden) => {
    const holding = (each: readonly Place[]) => ({ ...working(each), ...laden })
    const there = standsFor(world, box, "fire", holding).toSorted(
      (one, other) => one.x - other.x,
    )
    for (const place of [there[0], there[there.length - 1]]) {
      const state = holding([place])
      watch(stage, state, STEPS, () => {
        const { kind, line } = heldBy(state, "ann")
        const near = handsOf("ann")
          .map((hand) => ({
            hand,
            off: line
              .closestPointToPoint(hand, true, new Vector3())
              .distanceTo(hand),
          }))
          .toSorted((one, other) => one.off - other.off)
        const [works, holds] = near
        const left = Math.hypot(line.end.x - door.x, line.end.z - door.z)
        if (kind === "poker" || left > 0.53) {
          expect(works.off, kind).toBeLessThan(0.03)
        }
        expect(holds.hand.y).toBeGreaterThan(0.6)
        if ("keys" in laden) {
          const off = spotOf(`key of ${key}`).distanceTo(holds.hand)
          expect(off).toBeLessThan(0.2)
        }
        if ("bags" in laden) {
          const { x, z } = spotOf("bag-a")
          const off = Math.hypot(x - holds.hand.x, z - holds.hand.z)
          expect(off).toBeLessThan(0.2)
        }
      })
    }
  })

  it("has room for the head of a friend who helps, and takes turns with them", () => {
    for (const place of places) {
      const state = working([place, place])
      watch(stage, state, STEPS, () => {
        const between = headOf("ann").distanceTo(headOf("bob"))
        expect(between).toBeGreaterThan(2 * HEAD.radius)
        const kinds = ["ann", "bob"].map((id) => heldBy(state, id).kind)
        expect(kinds.toSorted()).toEqual(["log", "poker"])
      })
    }
  })

  it("keeps their body and head out of the stove, all through it", () => {
    const depthIn = depthsIn("stove", box)
    let step = 0
    watch(stage, working([places[0], places[0]]), STEPS, () => {
      step += 1
      if (step % 4 > 0) return
      for (const id of ["ann", "bob"]) {
        const depths = stage.cornersOf(id).map(depthIn)
        expect(Math.max(...depths), id).toBeLessThan(0.01)
      }
    })
  })

  it("walks round the stove to get there and back, also past a friend", () => {
    /** Follows them for a second, by which they are there. */
    const follow = (state: GameState) => {
      const ids = state.players.map(({ id }) => id)
      let last = ids.map(spotOf)
      for (let i = 0; i < stepsPerSecond; i += 1) {
        showAt(state, 1)
        const now = ids.map(spotOf)
        now.forEach(({ x, z }, who) => {
          const isIn = x > west && x < east && z > north && z < south
          expect(isIn, JSON.stringify(state.players[who].place)).toBe(false)
          const most = (2 * CONFIG.playerSpeed) / unitsPerTile
          expect(now[who].distanceTo(last[who])).toBeLessThan(most)
        })
        last = now
      }
    }
    for (const place of places) {
      const state = working([place, place])
      showAt(resting(state), stepsPerSecond)
      follow(state)
      follow(resting(state))
      expect(spotOf("ann").distanceTo(spotOf("bob"))).toBeLessThan(0.01)
      const { x, z } = toSpace(place)
      expect(spotOf("ann").distanceTo(new Vector3(x, 0, z))).toBeLessThan(0.01)
    }
  })

  it("goes there on their feet, with nothing in hand on the way", () => {
    for (const place of places) {
      const state = working([place])
      showAt(resting(state), stepsPerSecond)
      const feet: number[] = []
      let last = spotOf("ann")
      for (let i = 0; i < stepsPerSecond; i += 1) {
        const names = shownIn(showAt(state, 1))
        const now = spotOf("ann")
        if (now.distanceTo(last) < 1e-6) break
        const isThere = names.some((name) => name.startsWith("ann: "))
        if (!isThere) feet.push(stage.boneOf("ann", "leftFoot").position.z)
        last = now
      }
      // All but the last step of the way
      const far = Math.hypot(
        last.x - toSpace(place).x,
        last.z - toSpace(place).z,
      )
      const steps = (far * unitsPerTile) / CONFIG.playerSpeed
      expect(feet.length).toBeGreaterThanOrEqual(Math.floor(steps))
      if (steps < 5) continue
      expect(Math.max(...feet) - Math.min(...feet)).toBeGreaterThan(0.1)
    }
  })

  it("stays where they are drawn as a friend joins them", () => {
    const annAt = (state: GameState) => {
      showAt(state, stepsPerSecond)
      return spotOf("ann")
    }
    for (const place of places) {
      const alone = annAt(working([place]))
      for (const other of places) {
        const joined = annAt(working([place, other]))
        expect(joined.distanceTo(alone)).toBeLessThan(0.01)
      }
    }
  })

  it("holds still with reduced motion, with the poker in the fire", () => {
    const state = working([places[0]])
    showAt(state, stepsPerSecond, true)
    const before = spotOf("ann: poker")
    expect(before.z).toBeLessThan(door.z)
    showAt(state, stepsPerSecond / 4, true)
    expect(spotOf("ann: poker").distanceTo(before)).toBeLessThan(1e-6)
  })
})
