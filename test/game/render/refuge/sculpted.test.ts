import { MeshBasicMaterial, Vector3, type BufferGeometry } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { NAMES, sculptOf } from "@/src/game/render/refuge/people"
import { createFigure, JOINTS, type Joint } from "@/src/shared/render/figures"
import { standing } from "@/src/shared/render/stance"
import { havePeople } from "./people"

/* Those who were sculpted in Blender, once they are in the game. */

beforeAll(havePeople)

/** The corners that go with a joint more than with any other. */
const cornersOf = (shape: BufferGeometry, joint: Joint) => {
  const joints = shape.getAttribute("skinIndex")
  const weights = shape.getAttribute("skinWeight")
  const is = JOINTS.indexOf(joint)
  return Array.from({ length: joints.count }, (_, i) => i).filter((i) =>
    [0, 1, 2, 3].some(
      (by) =>
        joints.getComponent(i, by) === is && weights.getComponent(i, by) > 0.5,
    ),
  )
}

describe.each(NAMES)("%s", (name) => {
  it("stands on the ground, and isn't too much to draw", () => {
    const shape = sculptOf(name)
    shape.computeBoundingBox()
    const { min, max } = shape.boundingBox!
    expect(min.y).toBeCloseTo(0, 1)
    expect(max.y).toBeGreaterThan(1.2)
    expect(shape.index!.count / 3).toBeLessThan(22_000)
  })

  it("has every corner go along with the joints in full", () => {
    const weights = sculptOf(name).getAttribute("skinWeight")
    for (let i = 0; i < weights.count; i += 1) {
      const sum = [0, 1, 2, 3].reduce(
        (all, by) => all + weights.getComponent(i, by),
        0,
      )
      if (Math.abs(sum - 1) > 1e-4) expect(sum).toBe(1)
    }
  })

  it("has lids that shut over the eyes, and are out of sight while they are open", () => {
    const shape = sculptOf(name)
    const { mesh, hold, dispose } = createFigure(shape, new MeshBasicMaterial())
    /** How far ahead the foremost of it is. */
    const ahead = (joint: Joint) =>
      Math.max(
        ...cornersOf(shape, joint).map(
          (i) => mesh.getVertexPosition(i, new Vector3()).z,
        ),
      )
    const look = (eyes: number) => {
      const stance = standing()
      hold({ ...stance, face: { ...stance.face, eyes } })
      mesh.updateMatrixWorld(true)
      mesh.skeleton.update()
    }
    for (const side of ["left", "right"] as const) {
      look(0)
      expect(ahead(`${side}Lid`)).toBeGreaterThan(ahead(`${side}Eye`))
      look(1)
      expect(ahead(`${side}Lid`)).toBeLessThan(ahead(`${side}Eye`))
    }
    dispose()
  })
})
