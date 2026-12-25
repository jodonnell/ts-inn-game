import { describe, expect, it } from "vitest"
import { Box3, type BufferAttribute, type Mesh } from "three"
import { BUCKET_LOOKS, bucketShape } from "@/src/render/buckets"
import { dropAt } from "@/src/render/leaksView"
import { puddlePatch } from "@/src/render/mud"
import { RUG_HEIGHT } from "@/src/render/rugs"
import { standingAt } from "@/src/sim/buckets"
import { CONFIG } from "@/src/sim/config"
import { leakSpots } from "@/src/sim/leaks"
import type { GameState } from "@/src/sim/state"
import { quietInn as innWorld } from "../quietInn"
import { at, builtInn, find, game, mudAt, sceneOf, spotOf } from "./shownInn"
import { still } from "./still"

const spots = leakSpots(innWorld, CONFIG)
const inHall = spots.find(({ room }) => room === "hallway")!
const onBed = spots.find(({ bed, room }) => bed && room === "room-3")!
const dropOf = ({ id }: { id: string }) => `${id}: drop`
const { holds, bucketSize } = CONFIG.leaks

const hallWith = (changes: Partial<GameState>) =>
  game({ ann: { x: inHall.x, y: inHall.y } }, changes)

describe("a bucket", () => {
  const area = {
    width: bucketSize.width / CONFIG.unitsPerTile,
    depth: bucketSize.height / CONFIG.unitsPerTile,
  }

  it("stands on any rug, within its place, and shows how full it is", () => {
    const looks = Array.from({ length: BUCKET_LOOKS }, (_, i) =>
      bucketShape(i / (BUCKET_LOOKS - 1), area),
    )
    for (const shape of looks) {
      const { min, max } = new Box3().setFromBufferAttribute(
        shape.getAttribute("position") as BufferAttribute,
      )
      expect(min.y).toBeGreaterThanOrEqual(RUG_HEIGHT)
      expect(max.x - min.x).toBeLessThanOrEqual(area.width)
      expect(max.z - min.z).toBeLessThanOrEqual(area.depth + 0.01)
    }
    const corners = looks.map((shape) => shape.getAttribute("position").count)
    // None of it has any water in it.
    expect(corners[0]).toBeLessThan(corners[1])
  })

  it("looks fuller the more water is in it, and is higher on a bed", () => {
    const looks = [0, holds / 2, holds].map((water) => {
      const buckets = { "bucket-1": standingAt(inHall, water, CONFIG) }
      const { scene } = sceneOf(hallWith({ buckets }))
      return (find(scene, "bucket-1") as Mesh).geometry
    })
    expect(new Set(looks).size).toBe(3)
    const buckets = { "bucket-1": standingAt(onBed, 0, CONFIG) }
    const state = game({ ann: at("room-3", 9, 10) }, { buckets })
    expect(spotOf(sceneOf(state).scene, "bucket-1").y).toBeGreaterThan(0.4)
  })
})

describe("a leak", () => {
  const leaks = { [inHall.id]: 0 }

  it("drips where it is, once it has begun, and only in a room in view", () => {
    const { scene } = sceneOf(hallWith({ leaks }))
    const drop = find(scene, dropOf(inHall))
    expect(drop.visible).toBe(true)
    const { x, z } = spotOf(scene, dropOf(inHall))
    expect(x).toBeCloseTo(inHall.x / CONFIG.unitsPerTile)
    expect(z).toBeCloseTo(inHall.y / CONFIG.unitsPerTile)
    sceneOf(hallWith({ leaks: { [inHall.id]: -5 } }))
    expect(drop.visible).toBe(false)
    sceneOf(game({ ann: at("room-3", 9, 10) }, { leaks }))
    expect(drop.visible).toBe(false)
  })

  it("falls ever faster, over and over, and hangs still with reduced motion", () => {
    const heights = [0, 0.25, 0.5, 0.75].map((share) => dropAt(share, 0).y)
    const falls = heights.slice(1).map((height, i) => heights[i] - height)
    expect(falls.every((fall) => fall > 0)).toBe(true)
    expect(falls[2]).toBeGreaterThan(falls[0])
    const inn = builtInn()
    const state = hallWith({ leaks })
    const ys = [0, 3, 7].map((more) => {
      inn.show(still({ ...state, step: state.step + more }), "ann", true)
      return spotOf(inn.scene, dropOf(inHall)).y
    })
    expect(new Set(ys).size).toBe(1)
  })
})

describe("water on a floor", () => {
  it("is drawn as a puddle, and mud as mud", () => {
    const { x, y } = at("hallway", 10, 8)
    const mud = [
      mudAt("mud-1-gus", { x, y }),
      mudAt("puddle-1-leak", { x: x + 3200, y }),
    ]
    const { scene } = sceneOf(game({ ann: { x, y } }, { mud }))
    const shown: string[] = []
    scene.traverse(({ name, visible }) => {
      if (visible && (name === "mud" || name === "puddle")) shown.push(name)
    })
    expect(shown.sort()).toEqual(["mud", "puddle"])
    const shape = puddlePatch(CONFIG.mudPatch, CONFIG.unitsPerTile)
    const { min, max } = new Box3().setFromBufferAttribute(
      shape.getAttribute("position") as BufferAttribute,
    )
    expect(min.y).toBeGreaterThanOrEqual(RUG_HEIGHT)
    expect(max.y).toBeLessThan(RUG_HEIGHT + 0.03)
  })
})
