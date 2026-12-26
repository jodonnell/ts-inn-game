import { Vector3 } from "three"
import { describe, expect, it } from "vitest"
import { aimCamera, createCamera } from "@/src/render/camera"
import { toSpace } from "@/src/render/space"
import { viewFrom, WALL_HEIGHT } from "@/src/render/view"
import { middleOf } from "@/src/sim/world"
import { tallInn } from "../sim/tallInn"

/* The inn with a floor above, as it is drawn: see src/render/stairs.ts. */

const WINDOW = { width: 1440, height: 900 }

describe("the camera", () => {
  it("sees all of every room, however far down the map its floor is", () => {
    const camera = createCamera()
    for (const [name, room] of Object.entries(tallInn.rooms)) {
      const place = middleOf(room.floors[0])
      aimCamera(camera, viewFrom(tallInn, place, WINDOW))
      const { x, y, width, height } = room
      for (const corner of [
        { x, y },
        { x: x + width, y: y + height },
      ])
        for (const up of [-3, WALL_HEIGHT + 2]) {
          const at = toSpace(corner, up)
          const { z } = new Vector3(at.x, at.y, at.z).project(camera)
          expect(Math.abs(z), name).toBeLessThan(1)
        }
    }
  })
})
