import { describe, expect, it, vi } from "vitest"
import {
  MeshLambertMaterial,
  ShaderLib,
  Vector3,
  type Material,
  type SkinnedMesh,
} from "three"
import { armTowards, POSE_NAMES, poseAt } from "@/src/render/poses"
import { createFigure, JOINTS } from "@/src/render/figures"
import { makePeopleShapes } from "@/src/render/people"
import { BODY, HEAD, SIDES, standing, type Stance } from "@/src/render/stance"
import { walkAt } from "@/src/render/stride"
import { coversOf } from "./looking"

const shapes = makePeopleShapes()
const people = {
  "the first manager": shapes.managers[0],
  "the second manager": shapes.managers[1],
  "a wet guest": shapes.guest.wet,
  "a dry guest": shapes.guest.dry,
}
const figureOf = (shape = shapes.managers[0]) =>
  createFigure(shape, new MeshLambertMaterial())

/** Where every corner of someone is who holds themselves like this. */
const cornersOf = (shape: typeof shapes.guest.wet, stance: Stance) => {
  const { mesh, hold } = figureOf(shape)
  hold(stance)
  mesh.updateMatrixWorld(true)
  return Array.from({ length: shape.getAttribute("position").count }, (_, i) =>
    mesh.getVertexPosition(i, new Vector3()),
  )
}

describe("someone's joints", () => {
  it.each(SIDES)("put the %s hand where the arm reaches for", (side) => {
    const { mesh, hold, handAt } = figureOf()
    const sign = side === "left" ? 1 : -1
    for (const [x, y, z] of [
      [0.4, 0.95, 0.1],
      [0.1, 0.55, 0.2],
      [0.25, 0.5, -0.1],
    ]) {
      const spot = { x: sign * x, y, z }
      const { arms, ...rest } = standing()
      hold({ ...rest, arms: { ...arms, [side]: armTowards(side, spot) } })
      mesh.updateMatrixWorld(true)
      const hand = handAt(side, new Vector3())
      expect(hand.distanceTo(new Vector3(spot.x, spot.y, spot.z))).toBeCloseTo(
        0,
      )
    }
  })

  it("go with them when they turn, and lean from the hips", () => {
    const { mesh, hold, handAt } = figureOf()
    const { body, ...rest } = standing()
    mesh.position.set(5, 0, 3)
    mesh.rotation.y = Math.PI / 2
    hold({ ...rest, body: { ...body, lean: 0.5 } })
    mesh.updateMatrixWorld(true)
    const hand = handAt("left", new Vector3())
    // They face east, so their left is north.
    expect(hand.z).toBeLessThan(3 - BODY.shoulder.x)
    const upright = figureOf()
    upright.hold(standing())
    upright.mesh.updateMatrixWorld(true)
    const before = upright.handAt("left", new Vector3())
    expect(hand.x - 5).toBeGreaterThan(before.z)
  })

  it("put each foot where the stride has it", () => {
    for (const strides of [0.1, 0.4, 0.7, 0.9]) {
      const stance = walkAt(strides, 3.75)
      const corners = cornersOf(shapes.managers[0], stance)
      const rest = cornersOf(shapes.managers[0], standing())
      SIDES.forEach((side) => {
        const sign = side === "left" ? 1 : -1
        // The soles
        const under = rest.flatMap(({ x, y }, i) =>
          y < 0.01 && x * sign > 0 ? [i] : [],
        )
        expect(under.length).toBeGreaterThan(10)
        const { ahead, up, toes } = stance.legs[side]
        if (up > 0 || toes !== 0) return
        for (const i of under) {
          expect(corners[i].z - rest[i].z).toBeCloseTo(ahead, 5)
          expect(corners[i].y).toBeCloseTo(rest[i].y, 5)
        }
      })
    }
  })
})

it("has trousers reach the shoes, however long the stride", () => {
  const { mesh, hold } = figureOf()
  const { upper, lower } = BODY.leg
  const bone = (name: (typeof JOINTS)[number]) =>
    mesh.skeleton.bones[JOINTS.indexOf(name)]
  let longest = 0
  for (let strides = 0; strides < 1; strides += 0.05) {
    hold(walkAt(strides, 3.75))
    mesh.updateMatrixWorld(true)
    for (const side of SIDES) {
      const end = bone(`${side}Shin`).localToWorld(new Vector3(0, -lower, 0))
      const shoe = bone(`${side}Foot`).getWorldPosition(new Vector3())
      const hip = bone(`${side}Thigh`).getWorldPosition(new Vector3())
      longest = Math.max(longest, hip.distanceTo(shoe))
      expect(end.distanceTo(shoe)).toBeLessThan(0.002)
    }
  }
  // Some strides are too long for the legs.
  expect(longest).toBeGreaterThan(upper + lower + 0.01)
})

describe.each(Object.entries(people))("%s", (_, shape) => {
  const calm = { seconds: 1, isCalm: true }

  it("is one shape of few enough triangles for a crowd", () => {
    expect(shape.getAttribute("position").count / 3).toBeLessThanOrEqual(6000)
  })

  it("has hair in locks, seen from behind too, and no smooth cap", () => {
    const { y: middle, squash } = HEAD
    const colors = shape.getAttribute("color")
    const seen = new Set<string>()
    const far = cornersOf(shape, standing()).flatMap(({ x, y, z }, i) => {
      if (z > -0.15 || y < middle - 0.05 || y > middle + 0.1) return []
      const out = Math.hypot(x, (y - middle) / squash, z)
      // Not the skin under it
      if (out < HEAD.radius + 0.001) return []
      seen.add([colors.getX(i), colors.getY(i), colors.getZ(i)].join())
      return [out]
    })
    expect(Math.max(...far) - Math.min(...far)).toBeGreaterThan(0.012)
    expect(seen.size).toBeGreaterThanOrEqual(2)
  })

  it("has hair that comes down as far on the one side as on the other", () => {
    const { y: middle, squash } = HEAD
    const colors = shape.getAttribute("color")
    const colorAt = (i: number) =>
      [colors.getX(i), colors.getY(i), colors.getZ(i)].join()
    const corners = cornersOf(shape, standing())
    const isOverSkin = ({ x, y, z }: Vector3) =>
      Math.hypot(x, (y - middle) / squash, z) > HEAD.radius + 0.001
    const ofHair = new Set(
      corners.flatMap((corner, i) =>
        corner.z < -0.2 && corner.y > middle && isOverSkin(corner)
          ? [colorAt(i)]
          : [],
      ),
    )
    // Over and behind the ears, not the sideburns ahead of them
    const [left, right] = [1, -1].map((sign) =>
      Math.min(
        ...corners.flatMap(({ x, y, z }, i) =>
          x * sign > 0.2 && z > -0.15 && z < 0.05 && ofHair.has(colorAt(i))
            ? [y]
            : [],
        ),
      ),
    )
    expect(Math.abs(left - right)).toBeLessThan(0.03)
  })

  it("has fingers side by side at the end of each hand", () => {
    const knuckles = BODY.shoulder.y - BODY.arm.upper - BODY.arm.lower - 0.06
    const places = shape.getAttribute("position")
    for (const sign of [1, -1]) {
      const tips = Array.from({ length: places.count }, (_, i) => i)
        .filter((i) => places.getX(i) * sign > 0.14)
        .filter((i) => places.getY(i) < knuckles && places.getY(i) > 0.32)
        .map((i) => places.getZ(i))
        .filter((z) => Math.abs(z) < 0.07)
        .sort((one, other) => one - other)
      const gaps = tips.filter((z, i) => i > 0 && z - tips[i - 1] > 0.004)
      expect(gaps.length).toBeGreaterThanOrEqual(2)
    }
  })

  it("hangs together: every corner goes with its joints", () => {
    const weights = shape.getAttribute("skinWeight")
    for (let i = 0; i < weights.count; i += 1) {
      const sum =
        weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i)
      expect(sum).toBeCloseTo(1)
    }
  })

  it("is no taller or wider than the signs over them expect", () => {
    const corners = cornersOf(shape, standing())
    expect(Math.max(...corners.map(({ y }) => y))).toBeLessThan(1.53)
    expect(Math.max(...corners.map(({ x }) => Math.abs(x)))).toBeLessThan(0.41)
  })

  it("stands on the floor, and never goes into it", () => {
    const lowest = (stance: Stance) =>
      Math.min(...cornersOf(shape, stance).map(({ y }) => y))
    expect(lowest(standing())).toBeCloseTo(0, 2)
    const stances = [
      ...POSE_NAMES.map((pose) => poseAt(pose, calm)),
      ...Array.from({ length: 12 }, (_, i) => walkAt(i / 12, 3.75)),
    ]
    for (const stance of stances) {
      expect(lowest(stance)).toBeGreaterThan(-0.015)
    }
  })
})

describe.each(Object.entries(people))("the face of %s", (_, shape) => {
  /** How far each corner that moves goes up, with where it was. */
  const movedBy = (face: Partial<Stance["face"]>) => {
    const rest = standing()
    const before = cornersOf(shape, rest)
    const after = cornersOf(shape, { ...rest, face: { ...rest.face, ...face } })
    return before.flatMap((from, i) => {
      const up = after[i].y - from.y
      return after[i].distanceTo(from) > 0.002 ? [{ from, up }] : []
    })
  }
  const mean = (numbers: number[]) =>
    numbers.reduce((sum, each) => sum + each, 0) / numbers.length

  it("shuts its eyes", () => {
    const moved = movedBy({ eyes: 0 })
    expect(moved.length).toBeGreaterThan(20)
    for (const { from, up } of moved) {
      expect(Math.abs(from.y - 1.12)).toBeLessThan(0.07)
      expect(from.z).toBeGreaterThan(0.2)
      expect(Math.sign(up)).toBe(-Math.sign(from.y - 1.12))
    }
  })

  it("has brows that go up, and tilt with worry or anger", () => {
    const raised = movedBy({ brows: 1 })
    expect(raised.length).toBeGreaterThan(20)
    for (const { up } of raised) expect(up).toBeGreaterThan(0)
    const inner = (worry: number) =>
      mean(
        movedBy({ worry })
          .filter(({ from }) => Math.abs(from.x) < 0.08)
          .map(({ up }) => up),
      )
    expect(inner(1)).toBeGreaterThan(0.005)
    expect(inner(-1)).toBeLessThan(-0.005)
  })

  it("smiles with the corners of the mouth", () => {
    for (const smile of [1, -1]) {
      const moved = movedBy({ smile })
      expect(moved.length).toBeGreaterThan(10)
      for (const { from, up } of moved) {
        expect(Math.sign(up)).toBe(smile)
        expect(from.y).toBeLessThan(1.1)
        expect(Math.abs(from.x)).toBeGreaterThan(0.005)
      }
    }
  })

  it("opens its mouth, of which nothing is seen when shut", () => {
    const heights = movedBy({ open: 1 }).map(({ from }) => from.y)
    expect(heights.length).toBeGreaterThan(20)
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.002)
  })
})

describe("the shaders that bend someone", () => {
  const materialsOf = (mesh: SkinnedMesh) =>
    [
      [mesh.material as Material, ShaderLib.lambert],
      [mesh.customDepthMaterial as Material, ShaderLib.depth],
    ] as const

  it("get the joints as numbers, as a texture each frame would be slow", () => {
    const { mesh, hold } = figureOf()
    hold(walkAt(0.82, 2.5))
    mesh.updateMatrixWorld(true)
    mesh.skeleton.update()
    for (const [material, { vertexShader, fragmentShader }] of materialsOf(
      mesh,
    )) {
      const shader = {
        uniforms: {} as Record<string, { value: Float32Array }>,
        ...{ vertexShader, fragmentShader },
      }
      material.onBeforeCompile(shader as never, undefined as never)
      expect(shader.vertexShader).not.toContain("<skinning_pars_vertex>")
      expect(shader.vertexShader).not.toContain("boneTexture")
      const { bones, boneMatrices } = mesh.skeleton
      const { value } = shader.uniforms.uJoints
      expect(value).toHaveLength(bones.length * 16)
      expect(value).toEqual(boneMatrices!.slice(0, value.length))
    }
  })

  it("are the same for everyone, so none are made for who comes later", () => {
    const keysOf = (shape: typeof shapes.guest.wet) =>
      materialsOf(figureOf(shape).mesh).map(([material]) =>
        material.customProgramCacheKey(),
      )
    expect(keysOf(shapes.guest.wet)).toEqual(keysOf(shapes.managers[0]))
  })

  it("keep what else was done to the material", () => {
    const material = new MeshLambertMaterial()
    const done = vi.fn()
    material.onBeforeCompile = done
    const plain = materialsOf(figureOf().mesh)[0][0].customProgramCacheKey()
    const { mesh } = createFigure(shapes.managers[0], material)
    const [[own, { vertexShader }]] = materialsOf(mesh)
    own.onBeforeCompile({ vertexShader, uniforms: {} } as never, {} as never)
    expect(done).toHaveBeenCalledOnce()
    expect(own.customProgramCacheKey()).not.toBe(plain)
  })
})

it("has a long coat give way to the legs under it", () => {
  const rest = cornersOf(shapes.guest.wet, standing())
  const striding = walkAt(0.82, 2.5)
  expect(striding.legs.left.ahead).toBeGreaterThan(0.15)
  const corners = cornersOf(shapes.guest.wet, striding)
  /** How far ahead the hem is of where it hangs, in front of each leg. */
  const moved = (sign: 1 | -1) => {
    const hem = rest.flatMap(({ x, y, z }, i) =>
      y > 0.14 && y < 0.18 && z > 0.12 && x * sign > 0.05
        ? [corners[i].z - rest[i].z]
        : [],
    )
    expect(hem.length).toBeGreaterThan(0)
    return hem.reduce((sum, each) => sum + each, 0) / hem.length
  }
  expect(moved(1)).toBeGreaterThan(0.04)
  expect(moved(1)).toBeGreaterThan(moved(-1) + 0.04)
})

describe("a soaked guest", () => {
  const { wet, dry } = shapes.guest
  const lightOf = (shape: typeof wet) => {
    const all = [...shape.getAttribute("color").array]
    return all.reduce((sum, each) => sum + each, 0) / all.length
  }

  it("is darker and shinier than a dry one", () => {
    expect(lightOf(wet)).toBeLessThan(lightOf(dry) * 0.9)
    const glosses = (shape: typeof wet) =>
      Math.max(...coversOf(shape).map(({ gloss }) => gloss))
    expect(glosses(wet)).toBeGreaterThan(glosses(dry))
  })
})
