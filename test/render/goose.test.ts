import { afterAll, describe, expect, it } from "vitest"
import {
  MeshLambertMaterial,
  ShaderLib,
  Vector3,
  type Material,
  type SkinnedMesh,
} from "three"
import { createGoose, makeGooseShape } from "@/src/render/goose"
import { gooseStanding, type GooseStance } from "@/src/render/gooseMoves"
import { BODY, HEAD, SIDES, signOf } from "@/src/shared/render/stance"

const shape = makeGooseShape()
afterAll(() => shape.dispose())

const colors = shape.getAttribute("color")
/** The beak and the feet. Everything else is hardly any colour. */
const isOrange = (i: number) => colors.getX(i) > 6 * colors.getZ(i)

type Seen = Vector3 & { orange?: boolean }
/** Every corner of a goose that holds itself like this, but for the changes. */
const cornersOf = (change: Partial<GooseStance> = {}): Seen[] => {
  const { mesh, hold, dispose } = createGoose(shape, new MeshLambertMaterial())
  hold({ ...gooseStanding(), ...change })
  mesh.updateMatrixWorld(true)
  const corners = Array.from({ length: colors.count }, (_, i) =>
    Object.assign(mesh.getVertexPosition(i, new Vector3()), {
      orange: isOrange(i),
    }),
  )
  dispose()
  return corners
}
const most = (corners: Seen[], axis: "x" | "y" | "z") =>
  corners.reduce((far, corner) => Math.max(far, corner[axis]), -Infinity)
const least = (corners: Seen[], axis: "x" | "y" | "z") =>
  corners.reduce((far, corner) => Math.min(far, corner[axis]), Infinity)
/** Its feet are the only orange behind its breast, and near the floor. */
const feetOf = (corners: Seen[]) =>
  corners.filter(({ orange, y, z }) => orange && y < 0.12 && z < 0.25)
const beakOf = (corners: Seen[]) =>
  corners.filter(({ orange }, i) => orange && standingBeak.has(i))
const standingBeak = new Set(
  cornersOf().flatMap(({ orange, y }, i) => (orange && y > 0.3 ? [i] : [])),
)

describe("a goose", () => {
  it("stands on the floor, up to the hip or the waist of a person", () => {
    const corners = cornersOf()
    expect(least(corners, "y")).toBeCloseTo(0, 2)
    const top = most(corners, "y")
    expect(top).toBeGreaterThan(BODY.hip.y)
    expect(top).toBeLessThan(HEAD.y - HEAD.radius)
  })

  it("is alike on both sides", () => {
    const corners = cornersOf()
    expect(most(corners, "x")).toBeCloseTo(-least(corners, "x"), 3)
  })

  it("is one shape of few enough triangles", () => {
    expect(colors.count / 3).toBeLessThan(5000)
  })

  it("has its head where its stance has it, whatever its body does", () => {
    const still = cornersOf()
    const rolled = cornersOf({ roll: 0.2, pitch: 0.1, bodyAside: 0.02 })
    const beaks = [still, rolled].map(beakOf)
    beaks[0].forEach((at, i) =>
      expect(at.distanceTo(beaks[1][i])).toBeLessThan(1e-6),
    )
    const { headUp, headAhead } = gooseStanding()
    const low = cornersOf({ headUp: headUp - 0.2, headAhead: headAhead + 0.1 })
    const beak = beakOf(low)
    expect(most(beak, "y")).toBeCloseTo(most(beaks[0], "y") - 0.2)
    expect(most(beak, "z")).toBeCloseTo(most(beaks[0], "z") + 0.1)
  })

  it("opens its beak downwards", () => {
    const [shut, open] = [0, 1].map((gape) => beakOf(cornersOf({ gape })))
    expect(least(open, "y")).toBeLessThan(least(shut, "y") - 0.02)
    expect(most(open, "y")).toBeCloseTo(most(shut, "y"))
  })

  it("spreads its wings far wider than itself, and flaps them", () => {
    const [folded, spread, lifted] = [
      { open: 0 },
      { open: 1, lift: 0 },
      { open: 1, lift: 1 },
    ].map((wings) => cornersOf(wings))
    expect(most(spread, "x")).toBeGreaterThan(2 * most(folded, "x"))
    expect(least(spread, "x")).toBeCloseTo(-most(spread, "x"), 3)
    const heightOfTip = (corners: Seen[]) =>
      corners.reduce((far, corner) => (corner.x > far.x ? corner : far)).y
    expect(heightOfTip(lifted)).toBeGreaterThan(heightOfTip(spread) + 0.1)
  })

  it("puts each foot where its stance has it, flat on the floor", () => {
    const { legs } = gooseStanding()
    const still = cornersOf()
    for (const side of SIDES) {
      const stepping = cornersOf({
        legs: { ...legs, [side]: { ahead: 0.08, up: 0, toes: 0 } },
      })
      feetOf(still).forEach((at) => {
        const i = still.indexOf(at)
        const isItsOwn = at.x * signOf(side) > 0 && at.y < 0.005
        if (!isItsOwn) return
        expect(stepping[i].z - at.z).toBeCloseTo(0.08 - legs[side].ahead, 5)
        expect(stepping[i].y).toBeCloseTo(at.y, 5)
      })
      const lifted = cornersOf({
        legs: { ...legs, [side]: { ahead: 0, up: 0.05, toes: 0 } },
      })
      const own = feetOf(lifted).filter(({ x }) => x * signOf(side) > 0)
      expect(least(own, "y")).toBeCloseTo(0.05, 2)
    }
  })

  it("gives its joints to the shaders as numbers, as people do", () => {
    const { mesh, hold } = createGoose(shape, new MeshLambertMaterial())
    hold(gooseStanding())
    mesh.updateMatrixWorld(true)
    mesh.skeleton.update()
    for (const [material, code] of [
      [mesh.material as Material, ShaderLib.lambert],
      [mesh.customDepthMaterial as Material, ShaderLib.depth],
    ] as const) {
      const shader = {
        uniforms: {} as Record<string, { value: Float32Array }>,
        ...{ vertexShader: code.vertexShader, fragmentShader: "" },
      }
      material.onBeforeCompile(shader as never, undefined as never)
      expect(shader.vertexShader).not.toContain("boneTexture")
      const { bones, boneMatrices } = mesh.skeleton
      const { value } = shader.uniforms.uJoints
      expect(value).toEqual(boneMatrices!.slice(0, bones.length * 16))
    }
  })

  it("frees what is its own, and leaves the shape for other geese", () => {
    const freed: string[] = []
    const material = new MeshLambertMaterial()
    const { mesh, dispose } = createGoose(shape, material)
    const watched: [
      string,
      { addEventListener: SkinnedMesh["addEventListener"] },
    ][] = [
      ["material", material as never],
      ["shadow", mesh.customDepthMaterial as never],
      ["shape", shape as never],
    ]
    for (const [name, each] of watched) {
      each.addEventListener("dispose" as never, () => freed.push(name))
    }
    dispose()
    expect(freed).toEqual(["material", "shadow"])
  })
})
