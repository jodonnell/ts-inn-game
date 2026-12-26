import { describe, expect, it } from "vitest"
import {
  Box3,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Raycaster,
  Sphere,
  Vector3,
} from "three"
import { createBedding } from "@/src/render/bedding"
import { createFigure, JOINTS } from "@/src/shared/render/figures"
import { bedsIn, inBedAt } from "@/src/render/inBed"
import { layDown } from "@/src/render/lying"
import { makePeopleShapes } from "@/src/render/people"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

const beds = bedsIn(innWorld)
const { managers } = makePeopleShapes()
const start = createGame(innWorld, {
  ...{ seed: 1, players: ["ann", "bob"], scene: true },
})
/** When the picture comes up, they are woken, sit up, get up, and are up. */
const [DARK, WOKEN, SHOUT, TEXTS] = [120, 150, 200, 230]
const END = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
const UP = END - CONFIG.scene.steps.getUp

describe.each(beds.map((bed, i) => [bed.kind, bed, i] as const))(
  "the cover of the %s",
  (_, bed, i) => {
    const { shape, lay } = createBedding(bed)
    const cloth = new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide }))
    // Rays find it wherever it lies, and not just where it was made.
    shape.boundingSphere = new Sphere(new Vector3(), Infinity)
    const figure = createFigure(managers[i], new MeshLambertMaterial())
    const joints = managers[i].getAttribute("skinIndex")
    const rest = managers[i].getAttribute("position")
    // Triangles share most corners: once is enough.
    const unlike = new Map<string, number>()
    for (let corner = 0; corner < rest.count; corner += 1) {
      const at = new Vector3().fromBufferAttribute(rest, corner).toArray()
      unlike.set([...at, joints.getX(corner)].join(), corner)
    }
    const jointOf = (corner: number) => JOINTS[joints.getX(corner)]
    const placesOf = () =>
      Float32Array.from(shape.getAttribute("position").array)

    const show = (step: number) => {
      const state = { ...start, step: Math.floor(step) }
      const now = inBedAt(bed, state, step % 1, false)!
      lay(now.cover)
      figure.hold(now.lying.stance)
      layDown(figure.mesh, now.lying)
      figure.mesh.updateMatrixWorld(true)
      return now
    }
    /** Every corner of who is in it, and what it goes along with. */
    const corners = () =>
      [...unlike.values()].map((corner) => ({
        joint: jointOf(corner),
        at: figure.mesh
          .getVertexPosition(corner, new Vector3())
          .applyMatrix4(figure.mesh.matrixWorld),
      }))
    const heightAt = (x: number, z: number) => {
      const down = new Raycaster(new Vector3(x, 3, z), new Vector3(0, -1, 0))
      return down.intersectObject(cloth)[0]?.point.y
    }

    it.each([
      ...[DARK, DARK + 12, WOKEN + 24, SHOUT - 5, SHOUT + 4, SHOUT + 12],
      ...[0, 4, 8, 13, 22, 50].map((steps) => TEXTS + steps),
      UP - 1,
    ])("lies over the body in step %i, with nothing through it", (step) => {
      const { hem } = show(step).cover
      const isLying = step < TEXTS
      let under = 0
      const through: string[] = []
      for (const { joint, at } of corners()) {
        const isHead = !/Arm|Forearm|body|Thigh|Shin|Foot/.test(joint)
        // Once they are up on a hand, their arms are over it.
        if (isHead || (!isLying && /Arm|Forearm/.test(joint))) continue
        if (at.z < hem + 0.02) continue
        under += 1
        const top = heightAt(at.x, at.z) ?? -1
        if (top < at.y - 0.004) through.push(`${joint} ${at.toArray()}`)
      }
      expect(through).toEqual([])
      expect(under).toBeGreaterThan(100)
    })

    it("hangs down past the edge, as low as with nobody under it", () => {
      // Where the bed, or the seat, has its edge, and how high it is there
      const [edge, top] = bed.kind === "bed" ? [0.885, 0.578] : [0.944, 0.465]
      lay(null)
      const made = placesOf()
      show(DARK)
      const now = placesOf()
      let past = 0
      let highest = -Infinity
      for (let i = 0; i < made.length; i += 3) {
        // The folds of the quilt go in and out, and the blanket is put away.
        const isPast =
          bed.kind === "bed"
            ? made[i + 1] < top - 0.02 &&
              Math.abs(made[i] - bed.area.x - 0.5) > edge - 0.52
            : now[i] - bed.area.x > edge
        if (!isPast) continue
        past += 1
        const flat = bed.kind === "bed" ? made[i + 1] : top
        highest = Math.max(highest, now[i + 1] - flat)
      }
      expect(past).toBeGreaterThan(20)
      expect(highest).toBeLessThan(0.02)
    })

    it("comes up to the chin of who sleeps, and over nothing of the face", () => {
      const { hem } = show(DARK).cover
      const all = corners()
      const face = all.filter(({ joint }) => /head|corners|gape/.test(joint))
      const chin = Math.max(...face.map(({ at }) => at.z))
      expect(Math.abs(hem - chin)).toBeLessThan(0.1)
      // No more than the edge of the jaw
      const hidden = face.filter(
        ({ at }) => at.z > hem && (heightAt(at.x, at.z) ?? 0) > at.y,
      )
      expect(hidden.length).toBeLessThan(0.1 * face.length)
    })

    it("moves in no jumps, and ends as it lies in play", () => {
      lay(null)
      const made = placesOf()
      const furthest = (one: Float32Array, other: Float32Array) => {
        let most = 0
        for (let i = 0; i < one.length; i += 1) {
          most = Math.max(most, Math.abs(one[i] - other[i]))
        }
        return most
      }
      show(DARK)
      expect(furthest(placesOf(), made)).toBeGreaterThan(0.2)
      let before = placesOf()
      for (let step = DARK; step < END; step += 1 / 2) {
        show(step)
        const now = placesOf()
        expect(furthest(now, before), `step ${step}`).toBeLessThan(0.15)
        before = now
      }
      expect(furthest(before, made)).toBeLessThan(0.004)
      lay(null)
      expect(placesOf()).toEqual(made)
    })

    it("has them get out clear of the furniture", () => {
      const { x, z } = bed.area
      const box = (from: number[], to: number[]) =>
        new Box3(
          new Vector3(x + from[0], from[1], z + from[2]),
          new Vector3(x + to[0], to[1], z + to[2]),
        )
      // Where they lie, it gives a little.
      const solids =
        bed.kind === "bed"
          ? {
              post: box([0.87, 0, 1.86], [0.97, 0.72, 1.96]),
              footboard: box([0.08, 0.2, 1.89], [0.92, 0.5, 1.93]),
              nightstand: box([1.15, 0, 0], [1.85, 0.58, 0.58]),
              rail: box([0.9, 0.2, 0.1], [0.94, 0.37, 1.9]),
              mattress: box([0.13, 0.3, 0.14], [0.83, 0.46, 1.84]),
            }
          : {
              arm: box([0.1, 0.1, 1.82], [0.9, 0.5, 1.95]),
              seat: box([0.1, 0.1, 0.2], [0.87, 0.33, 1.8]),
            }
      for (let step = UP; step < END; step += 1) {
        show(step)
        const within = corners().flatMap(({ joint, at }) => [
          ...(at.y < -0.02 ? [`${joint} in the floor`] : []),
          ...Object.entries(solids).flatMap(([name, solid]) =>
            solid.containsPoint(at) ? [`${joint} in the ${name}`] : [],
          ),
        ])
        expect([...new Set(within)], `step ${step}`).toEqual([])
      }
    })
  },
)

it("is a quilt of no more triangles than a bed may have", () => {
  const [quilt, blanket] = beds.map((bed) => createBedding(bed).shape)
  expect(quilt.getAttribute("position").count / 3).toBeLessThan(2400)
  expect(blanket.getAttribute("position").count / 3).toBeLessThan(900)
})
