import { afterAll, describe, expect, it } from "vitest"
import { Box3, type Object3D } from "three"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { foamSpotsOf } from "@/src/sim/foam"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { still } from "./still"

const spots = foamSpotsOf(inn)
const inHallway = spots.filter(({ room }) => room === "hallway")
const [near, beside] = inHallway
const base = createGame(inn, { seed: 1, players: ["ann"] })
const foamy = (
  foam: Record<string, number>,
  place: Place = middleOf(near),
): GameState => ({
  ...{ ...base, playFrom: 0, step: 1000, guests: [], mud: [] },
  players: [{ id: "ann", place }],
  foam: { since: 0, spots: foam },
})

const built = createInnScene(inn)
afterAll(() => built.dispose())
const seenIn = (state: GameState, name: string) => {
  built.show(still(state), "ann")
  built.scene.updateMatrixWorld()
  const found: Object3D[] = []
  built.scene.traverseVisible((each) => {
    if (each.name === name) found.push(each)
  })
  return found.map((each) => new Box3().setFromObject(each))
}

describe("the foam", () => {
  it("is drawn on each spot where it is, over all that lies there", () => {
    const [patch, ...others] = seenIn(foamy({ [near.id]: 0 }), "foam")
    expect(others).toEqual([])
    const { x, z } = toSpace(middleOf(near))
    expect(Math.abs((patch.min.x + patch.max.x) / 2 - x)).toBeLessThan(0.2)
    expect(Math.abs((patch.min.z + patch.max.z) / 2 - z)).toBeLessThan(0.2)
    expect(patch.max.y).toBeGreaterThan(0.3)
    const two = foamy({ [near.id]: 0, [beside.id]: 0 })
    expect(seenIn(two, "foam")).toHaveLength(2)
    expect(seenIn({ ...two, foam: null }, "foam")).toEqual([])
  })

  it("sinks as it is mopped", () => {
    const [full] = seenIn(foamy({ [near.id]: 0 }), "foam")
    const [less] = seenIn(
      foamy({ [near.id]: CONFIG.foam.mopSteps - 1 }),
      "foam",
    )
    expect(less.max.y).toBeLessThan(full.max.y / 2)
  })

  it("isn't drawn in a room that isn't in view", () => {
    const place = middleOf(inn.rooms["manager-room"].floors[0])
    expect(seenIn(foamy({ [near.id]: 0 }, place), "foam")).toEqual([])
  })

  it("turns in the washer until that is stopped", () => {
    const place = middleOf(spots[0])
    const on = foamy({}, place)
    expect(seenIn(on, "washer: laundry")).toHaveLength(1)
    const off = { ...on, foam: { since: 0, stopped: 1, spots: {} } }
    expect(seenIn(off, "washer: laundry")).toEqual([])
  })

  it("is mopped up, and the washer stopped with both hands", () => {
    const washer = inn.rooms[spots[0].room].furniture.find(
      ({ kind }) => kind === "washer",
    )!
    const poseAt = (place: Place) => {
      const state = foamy({ [near.id]: 0 }, place)
      const players = state.players.map((each) => ({ ...each, workIn: 0 }))
      const ann = { kind: "player", id: "ann" } as const
      return deedOf(inn, { ...state, players }, ann, CONFIG).pose
    }
    expect(poseAt(middleOf(near))).toBe("scrub")
    const { x, y, width, height } = washer
    const before = y + height + CONFIG.playerHalfSize + 1
    expect(poseAt({ x: x + width / 2, y: before })).toBe("refill")
  })
})
