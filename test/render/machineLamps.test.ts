import { afterAll, describe, expect, it, vi } from "vitest"
import { Box3, Vector3, type Mesh, type ShaderMaterial } from "three"
import { areaOf } from "@/src/render/areas"
import { furnitureShapes } from "@/src/render/furniture"
import { createInnScene } from "@/src/render/innScene"
import { timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { join } from "@/src/shared/render/shapes"
import { finderIn } from "./finding"
import { still } from "./still"

const MACHINES = ["washer", "dryer"] as const
const COLORS = ["red", "orange", "yellow", "green"] as const

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const find = finderIn(inn.scene)

/** Both machines are done, so all of their lamps are on. */
const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const done = { sheets: 1, towels: 1, until: timeOf(game, CONFIG) - 1 }
const closet = innWorld.rooms["supply-closet"]
const place = closet.markers.entrance
inn.show(
  still({
    ...{ ...game, players: [{ id: "ann", place }] },
    laundry: { ...game.laundry, washer: done, dryer: done },
  }),
  "ann",
)
inn.scene.updateMatrixWorld(true)

const lampsOf = (machine: string) =>
  COLORS.map((color) => find<Mesh>(`${machine}: ${color}`))
const all = MACHINES.flatMap(lampsOf)

/** How much room a lamp itself takes up, or the halo around it. */
const boxOf = ({ geometry, matrixWorld }: Mesh, part: "body" | "halo") => {
  const { position, halo } = geometry.attributes
  const box = new Box3()
  for (let i = 0; i < position.count; i += 1)
    if (halo.getX(i) === (part === "halo" ? 1 : 0))
      box.expandByPoint(new Vector3().fromBufferAttribute(position, i))
  return box.applyMatrix4(matrixWorld)
}

describe("the lamps of the washer and the dryer that are on", () => {
  it("shine by themselves, whatever the light, all by one material", () => {
    const materials = new Set(all.map(({ material }) => material))
    expect(materials.size).toBe(1)
    const [material] = materials as Set<ShaderMaterial>
    expect(material.isShaderMaterial).toBe(true)
    expect(material.lights).toBe(false)
    for (const { castShadow } of all) expect(castShadow).toBe(false)
  })

  it.each(MACHINES)(
    "have a halo each on the %s, up to the next lamp at most, and clear of the drum",
    (machine) => {
      const lamps = lampsOf(machine)
      const drum = new Box3().setFromObject(find(`${machine}: laundry`), true)
      lamps.forEach((lamp, i) => {
        const [body, halo] = [boxOf(lamp, "body"), boxOf(lamp, "halo")]
        expect(halo.min.x).toBeLessThan(body.min.x)
        expect(halo.max.x).toBeGreaterThan(body.max.x)
        expect(halo.max.y).toBeGreaterThan(body.max.y)
        expect(halo.min.y).toBeLessThan(body.min.y)
        expect(halo.min.y).toBeGreaterThan(drum.max.y)
        // Further up, where there is no other lamp, onto the machine itself
        const [across, up] = [halo.max.x - body.max.x, halo.max.y - body.max.y]
        expect(up).toBeGreaterThan(1.4 * across)
        if (i > 0)
          expect(halo.min.x).toBeGreaterThan(boxOf(lamps[i - 1], "body").max.x)
        if (i < lamps.length - 1)
          expect(halo.max.x).toBeLessThan(boxOf(lamps[i + 1], "body").min.x)
      })
    },
  )

  it.each(MACHINES)(
    "are large on the %s, and still far enough apart to be counted",
    (machine) => {
      const piece = closet.furniture.find(({ kind }) => kind === machine)!
      const shape = join(
        furnitureShapes(machine, areaOf(piece, CONFIG), "good"),
      )
      shape.computeBoundingBox()
      const { min: left, max: right } = shape.boundingBox!
      const wide = right.x - left.x
      const bodies = lampsOf(machine).map((lamp) => boxOf(lamp, "body"))
      bodies.forEach(({ min, max }, i) => {
        const size = max.x - min.x
        expect(size).toBeGreaterThan(wide / 8)
        if (i > 0)
          expect(min.x - bodies[i - 1].max.x).toBeGreaterThan(0.3 * size)
      })
    },
  )

  it("are drawn before anything else that is seen through, as doors before them are", () => {
    for (const { renderOrder } of all) expect(renderOrder).toBeLessThan(0)
  })

  it("are freed with the scene", () => {
    const own = createInnScene(innWorld)
    const { material } = own.scene.getObjectByName("dryer: red") as Mesh
    const freed = vi.spyOn(material as ShaderMaterial, "dispose")
    own.dispose()
    expect(freed).toHaveBeenCalledOnce()
  })
})
