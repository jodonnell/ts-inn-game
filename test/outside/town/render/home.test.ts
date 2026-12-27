import { Mesh, Raycaster, Vector3, type Intersection } from "three"
import { describe, expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import { buildInn, buildPart, DOOR_LEAF } from "@/src/outside/town/render/home"
import { BLOCKS, ENTRY } from "@/src/outside/town/render/homeBlocks"
import { createMason } from "@/src/outside/town/render/mason"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import {
  FRONT_DOOR,
  lakesideAt,
  PART_IDS,
  WINGS,
} from "@/src/outside/town/sim/map/lakeside"

/* The inn as it is drawn from outside. In tiles, from the corner of the lakeside. */

const { starts } = lakesideAt({ x: 0, y: 0 })
/** Where the camera is from anything. */
const TO_CAMERA = new Vector3(0.4545, 0.766, 0.4545).normalize()

describe("the roofs of the inn", () => {
  it("cover all of its floor plan and no more, but for the entry", () => {
    const from = {
      x: Math.min(...WINGS.map(({ x }) => x)),
      y: Math.min(...WINGS.map(({ y }) => y)),
    }
    const to = Math.max(...WINGS.map(({ x, width }) => x + width))
    for (let x = from.x - 0.75; x < to + 1; x += 0.5)
      for (let y = from.y - 0.75; y < from.y + 40; y += 0.5) {
        const at = { x, y }
        const isInn = WINGS.some((wing) => isInPiece(wing, at))
        const isRoofed = [...BLOCKS, ENTRY].some((one) => isInPiece(one, at))
        expect(isRoofed, `${x} ${y}`).toBe(isInn)
      }
  })

  it("are over all that there is upstairs as well", () => {
    const [wings, blocks] = [WINGS, BLOCKS].map((all) =>
      all.filter(({ isUpstairs }) => isUpstairs),
    )
    expect(wings.length).toBeGreaterThan(0)
    for (const { x, y, width, depth } of wings)
      for (let along = 0.25; along < width; along += 0.5)
        for (let down = 0.25; down < depth; down += 0.5) {
          const at = { x: x + along, y: y + down }
          expect(
            blocks.some((one) => isInPiece(one, at)),
            `${at.x} ${at.y}`,
          ).toBe(true)
        }
  })

  it("are many, and none so large that it is all one sees", () => {
    const { width, depth } = WINGS.find(({ id }) => id === "rooms")!
    for (const block of BLOCKS)
      expect(block.width * block.depth).toBeLessThan((width * depth) / 3)
  })
})

describe("the front door", () => {
  const m = createMason()
  const lamps: Vector3[] = []
  const tools: Tools = {
    m,
    shine: (at) => void lamps.push(new Vector3(...m.placeOf(at))),
    sign: () => {},
  }
  buildInn(tools)
  // Nor does anything hide it that is bought later, as high as that may be.
  for (const part of PART_IDS) buildPart(tools, part)
  const inn = new Mesh(m.finish()!)
  /** What is between there and the camera. */
  const before = (x: number, y: number, z: number): readonly Intersection[] =>
    new Raycaster(new Vector3(x, y, z), TO_CAMERA, 0.2).intersectObject(inn)

  it("shows who stands before it, all of them", () => {
    const { x, y, width } = FRONT_DOOR
    const spots = [
      ...starts,
      { x: x + width / 2, y: y - 1.2 },
      { x: x + width / 2, y: y - 3 },
    ]
    for (const spot of spots)
      for (const up of [0.4, 0.9, 1.4])
        expect(before(spot.x, up, spot.y), `${spot.x} ${up}`).toEqual([])
  })

  it("stands open, and is to be seen itself", () => {
    const { x, z, long } = DOOR_LEAF
    for (const [along, up] of [
      [0.3, 0.7],
      [0.5, 1.2],
      [0.7, 1.5],
    ])
      expect(before(x + 0.1, up, z + along * long)).toEqual([])
  })

  it("is lit from before it", () => {
    const { x, y } = FRONT_DOOR
    const near = lamps.filter(
      (lamp) =>
        Math.abs(lamp.x - x - 1) < 3 && y - lamp.z > 0 && y - lamp.z < 4,
    )
    expect(near.length).toBeGreaterThan(1)
  })
})
