import { describe, expect, it, vi } from "vitest"
import {
  MeshLambertMaterial,
  ShaderLib,
  Vector3,
  type Material,
  type SkinnedMesh,
} from "three"
import { armTowards } from "@/src/render/limbs"
import { POSE_NAMES, poseAt } from "@/src/render/poses"
import { createFigure, JOINTS } from "@/src/shared/render/figures"
import { makePeopleShapes } from "@/src/render/people"
import {
  BODY,
  FACE,
  HEAD,
  SIDES,
  standing,
  type Stance,
} from "@/src/shared/render/stance"
import { walkAt } from "@/src/shared/render/stride"

const shapes = makePeopleShapes()
const people = {
  "the first manager": shapes.managers[0],
  "the second manager": shapes.managers[1],
  "a wet guest": shapes.guest.wet,
  "a dry guest": shapes.guest.dry,
  "the guest in bed": shapes.guest.inBed,
  Sally: shapes.maid,
  Lyle: shapes.handyman,
  ...Object.fromEntries(
    shapes.sleepers.map((shape, i) => [`sleeper ${i + 1}`, shape]),
  ),
  ...Object.fromEntries(
    shapes.dressed.map((shape, i) => [`sleeper ${i + 1}, dressed`, shape]),
  ),
}

/** The corners of a shape that go along with one of these joints. */
const going = (
  shape: typeof shapes.guest.wet,
  ...joints: (typeof JOINTS)[number][]
) => {
  const index = shape.getAttribute("skinIndex")
  const weight = shape.getAttribute("skinWeight")
  const wanted = joints.map((joint) => JOINTS.indexOf(joint))
  return Array.from({ length: index.count }, (_, i) => i).filter((i) =>
    [0, 1, 2, 3].some(
      (by) =>
        weight.getComponent(i, by) > 0.5 &&
        wanted.includes(index.getComponent(i, by)),
    ),
  )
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

/** What colour each corner of a shape has. */
const colorsOf = (shape: typeof shapes.guest.wet) => {
  const colors = shape.getAttribute("color")
  return (i: number) => [colors.getX(i), colors.getY(i), colors.getZ(i)].join()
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
    const necks = [mesh, upright.mesh].map(({ skeleton }) =>
      skeleton.bones[JOINTS.indexOf("head")].getWorldPosition(new Vector3()),
    )
    expect(necks[0].x - 5).toBeGreaterThan(necks[1].z + 0.1)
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

  it("is half head, which is wider than it is tall", () => {
    const corners = cornersOf(shape, standing())
    // Its skin, without its hair and what it wears
    const ofHead = going(shape, "head")
    const colorAt = colorsOf(shape)
    const places = ofHead
      .filter((i) => colorAt(i) === colorAt(ofHead[0]))
      .map((i) => corners[i])
    const sizeAlong = (way: "x" | "y") => {
      const along = places.map((place) => place[way])
      return Math.max(...along) - Math.min(...along)
    }
    expect(sizeAlong("y")).toBeGreaterThan(0.6)
    expect(sizeAlong("x")).toBeGreaterThan(sizeAlong("y"))
  })

  it("has a mitten with a thumb at the end of each arm", () => {
    const knuckles = BODY.shoulder.y - BODY.arm.upper - BODY.arm.lower
    const places = shape.getAttribute("position")
    for (const side of SIDES) {
      const ahead = going(shape, `${side}Forearm`)
        .filter((i) => Math.abs(places.getY(i) - knuckles) < 0.05)
        .map((i) => places.getZ(i))
      // The thumb reaches further ahead than the hand does behind.
      expect(Math.max(...ahead)).toBeGreaterThan(-Math.min(...ahead) + 0.003)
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
    expect(Math.max(...corners.map(({ x }) => Math.abs(x)))).toBeLessThan(0.43)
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

  it("shuts its eyes with lids, which come down over them", () => {
    const { up, ahead } = FACE.eye
    const lids = going(shape, "leftLid", "rightLid")
    expect(lids.length).toBeGreaterThan(20)
    const rest = standing()
    /** How far down over the front of the eyes they come. */
    const lowest = (eyes: number) => {
      const corners = cornersOf(shape, {
        ...rest,
        face: { ...rest.face, eyes },
      })
      const before = lids
        .map((i) => corners[i])
        .filter(({ z }) => z > ahead + 0.06)
      return Math.min(...before.map(({ y }) => y), HEAD.y + up + 0.2)
    }
    // Nothing of them is before an open eye.
    expect(lowest(1)).toBe(HEAD.y + up + 0.2)
    expect(lowest(0.5)).toBeLessThan(lowest(0.8))
    expect(lowest(0)).toBeLessThan(HEAD.y + up - 0.08)
    // Nothing else moves.
    expect(movedBy({ eyes: 0 }).length).toBeLessThanOrEqual(lids.length)
  })

  it("has eyes that swell in a fright", () => {
    const eyes = going(shape, "leftEye", "rightEye")
    expect(eyes.length).toBeGreaterThan(20)
    const rest = standing()
    const tallAt = (open: number) => {
      const face = { ...rest.face, eyes: open }
      const corners = cornersOf(shape, { ...rest, face })
      const heights = eyes.map((i) => corners[i].y)
      return Math.max(...heights) - Math.min(...heights)
    }
    expect(tallAt(1.2)).toBeGreaterThan(1.05 * tallAt(1))
    expect(tallAt(0.3)).toBeCloseTo(tallAt(1))
  })

  it("has brows that go up, and tilt with worry or anger", () => {
    const raised = movedBy({ brows: 1 })
    expect(raised.length).toBeGreaterThan(20)
    for (const { up } of raised) expect(up).toBeGreaterThan(0)
    const nearest = Math.min(...raised.map(({ from }) => Math.abs(from.x)))
    const inner = (worry: number) =>
      mean(
        movedBy({ worry })
          .filter(({ from }) => Math.abs(from.x) < nearest + 0.03)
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
        expect(from.y).toBeLessThan(HEAD.y)
        expect(Math.abs(from.x)).toBeGreaterThan(0.005)
      }
    }
  })

  it("is always agape: its mouth is a hollow, with teeth at its top", () => {
    const corners = cornersOf(shape, standing())
    const colors = shape.getAttribute("color")
    const mouth = going(shape, "gape")
    const lightAt = (i: number) =>
      colors.getX(i) + colors.getY(i) + colors.getZ(i)
    const depths = mouth.map((i) => corners[i].z)
    const deepest = Math.min(...depths)
    expect(Math.max(...depths) - deepest).toBeGreaterThan(0.12)
    // The further in, the darker
    const inside = mouth.filter((i) => corners[i].z < deepest + 0.01)
    const lips = mouth.filter((i) => corners[i].z > deepest + 0.12)
    expect(Math.max(...inside.map(lightAt))).toBeLessThan(
      0.3 * mean(lips.map(lightAt)),
    )
  })

  it("opens its mouth wider still", () => {
    const moved = movedBy({ open: 1 })
    expect(moved.length).toBeGreaterThan(20)
    const heights = moved.map(({ from }) => from.y)
    const middle = (Math.max(...heights) + Math.min(...heights)) / 2
    for (const { from, up } of moved) {
      if (Math.abs(from.y - middle) < 0.04) continue
      expect(Math.sign(up)).toBe(Math.sign(from.y - middle))
    }
  })
})

it("tells everyone from everyone else by the colour of their skin", () => {
  const skinOf = (shape: typeof shapes.guest.wet) =>
    colorsOf(shape)(going(shape, "head")[0])
  const { managers, guest, sleepers, dressed } = shapes
  const all = [...managers, guest.dry, ...sleepers].map(skinOf)
  expect(new Set(all).size).toBe(all.length)
  expect(dressed.map(skinOf)).toEqual(sleepers.map(skinOf))
  expect(skinOf(guest.inBed)).toBe(skinOf(guest.dry))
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
  /** How light their coat is, without the drops on it. */
  const lightOf = (shape: typeof wet) => {
    const [first] = going(shape, "body")
    return colorsOf(shape)(first)
      .split(",")
      .reduce((sum, each) => sum + Number(each), 0)
  }

  it("is darker and shinier than a dry one", () => {
    expect(lightOf(wet)).toBeLessThan(lightOf(dry) * 0.9)
    const glossOf = (shape: typeof wet) =>
      shape.getAttribute("surface").getW(going(shape, "body")[0])
    expect(glossOf(wet)).toBeGreaterThan(glossOf(dry))
  })
})

describe("somebody who breathes in deep", () => {
  const figure = createFigure(shapes.guest.dry, new MeshLambertMaterial())
  const { skeleton } = figure.mesh
  const sizeOf = (joint: (typeof JOINTS)[number]) => {
    figure.mesh.updateMatrixWorld(true)
    const bone = skeleton.bones[JOINTS.indexOf(joint)]
    return bone.getWorldScale(new Vector3()).x
  }

  it("has their chest swell, but not their head and arms", () => {
    figure.hold(standing(), { swells: 0.2 })
    expect(sizeOf("body")).toBeCloseTo(1.2)
    expect(sizeOf("head")).toBeCloseTo(1)
    expect(sizeOf("leftForearm")).toBeCloseTo(1)
    figure.hold(standing())
    expect(sizeOf("body")).toBeCloseTo(1)
  })

  it("can have one eye open and the other shut", () => {
    const lid = (side: "left" | "right") =>
      skeleton.bones[JOINTS.indexOf(`${side}Lid`)].rotation.x
    figure.hold(standing(), { winks: 0 })
    expect(lid("left")).not.toBeCloseTo(lid("right"))
    figure.hold(standing())
    expect(lid("left")).toBeCloseTo(lid("right"))
    figure.dispose()
  })
})
