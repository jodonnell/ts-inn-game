import {
  Sphere,
  Vector3,
  type BufferGeometry,
  type Material,
  type SkinnedMesh,
} from "three"
import { closed, goingWith, jointAt, lying, through, tint } from "./animals"
import { bendable } from "@/src/shared/render/bendable"
import { lump } from "@/src/shared/render/bodies"
import { smooth } from "@/src/shared/render/easing"
import { cover, join, mixed, rod } from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"

/*
 * A skunk, larger than life so that it is seen at once, and its joints. Like people it is
 * a single mesh, which is drawn at once. What there is to see from afar is its tail.
 */

const FUR = 0x211d26
const STRIPE = 0xf6f1e6
const PINK = 0xe58c97
const EYE = 0xfffaf0
const BLACK = 0x0d0a0c

/** Where things are on a skunk that isn't moved. */
const HIPS = { y: 0.17, z: 0 }
const HEAD = { y: 0.24, z: 0.24 }
const TAIL = { y: 0.24, z: -0.24, long: 0.5, bends: 0.5 }
const LEG = { x: 0.09, top: 0.14, fore: 0.14, hind: -0.15 }

const LEGS = ["leftFore", "rightFore", "leftHind", "rightHind"] as const
type Leg = (typeof LEGS)[number]
const JOINTS = ["body", "head", "tail", "tip", ...LEGS] as const
type Joint = (typeof JOINTS)[number]
const goWith = goingWith<Joint>(JOINTS)

const placeOf = (leg: Leg) => ({
  x: signOf(leg.startsWith("left") ? "left" : "right") * LEG.x,
  z: leg.endsWith("Fore") ? LEG.fore : LEG.hind,
})

/** Two stripes along its back, which meet at its head. */
const stripes = (x: number, y: number, z: number) => {
  const off = Math.abs(Math.abs(x) - 0.055 * smooth((0.2 - z) / 0.2))
  const isUp = smooth((y - 0.24) / 0.03)
  return mixed(FUR, STRIPE, isUp * (1 - smooth((off - 0.022) / 0.012)))
}

const body = () =>
  goWith(
    tint(
      lying(
        [
          [-0.29, 0.2, 0, 0],
          [-0.275, 0.2, 0.07, 0.07],
          [-0.18, 0.2, 0.135, 0.125],
          [-0.05, 0.195, 0.14, 0.125],
          [0.1, 0.19, 0.115, 0.105],
          [0.2, 0.205, 0.08, 0.08],
          [0.25, 0.22, 0, 0],
        ],
        [24, 14],
        FUR,
      ),
      stripes,
    ),
    "body",
  )

const head = () => {
  const inHead = (shape: BufferGeometry) =>
    goWith(shape.translate(0, HEAD.y, HEAD.z), "head")
  const skull = tint(
    lying(
      [
        [-0.09, 0, 0, 0],
        [-0.08, 0, 0.06, 0.055],
        [-0.01, 0.01, 0.092, 0.082],
        [0.06, -0.005, 0.066, 0.058],
        [0.12, -0.022, 0.034, 0.03],
        [0.15, -0.026, 0, 0],
      ],
      [18, 12],
      FUR,
    ),
    // One stripe down to its nose
    (x, y) =>
      mixed(
        FUR,
        STRIPE,
        smooth((y - 0.01) / 0.02) * (1 - smooth((Math.abs(x) - 0.014) / 0.01)),
      ),
  )
  const face = SIDES.flatMap((side) => {
    const sign = signOf(side)
    return [
      lump([sign * 0.066, 0.068, -0.02], [0.032, 0.034, 0.016], FUR),
      lump([sign * 0.066, 0.068, -0.006], [0.018, 0.02, 0.008], PINK),
      cover(
        lump([sign * 0.047, 0.026, 0.062], [0.024, 0.027, 0.016], EYE),
        ...(["plain", 0.6] as const),
      ),
      lump([sign * 0.046, 0.026, 0.076], [0.012, 0.015, 0.007], BLACK),
    ]
  })
  const nose = lump([0, -0.02, 0.15], [0.02, 0.016, 0.014], PINK)
  return [skull, ...face, nose].map(inHead)
}

/** Straight out behind it, as bushy as it gets. */
const tail = () => {
  const { y, z, long, bends } = TAIL
  const widthAt = through([[0.03], [0.085], [0.12], [0.135], [0.11], [0]])
  const shape = closed(
    14,
    16,
    (round, v) => {
      const [wide] = widthAt(v)
      // Tufts of hair
      const shaggy = wide * (1 + 0.1 * Math.sin(5 * round + 14 * v))
      return [
        Math.cos(round) * shaggy,
        y + Math.sin(round) * shaggy,
        z + 0.04 - (long + 0.04) * v,
      ]
    },
    FUR,
  )
  tint(shape, (x, up, back) => {
    const v = (z - back) / long
    const isMiddle = 1 - smooth((Math.abs(x) - 0.03) / 0.02)
    const isUp = smooth((up - y) / 0.03)
    return mixed(
      FUR,
      STRIPE,
      Math.max(isMiddle * isUp, smooth((v - 0.72) / 0.1)),
    )
  })
  return goWith(shape, "tail", (_, __, back) => [
    ...(["tail", "tip"] as const),
    smooth(((z - back) / long - bends) / 0.3 + 0.5),
  ])
}

const legOf = (leg: Leg) => {
  const { x, z } = placeOf(leg)
  return [
    rod(
      [
        [x, 0.02, z],
        [x, LEG.top, z],
      ],
      ...([0.034, FUR, 1] as const),
    ),
    lump([x, 0.022, z + 0.022], [0.04, 0.022, 0.052], FUR),
  ].map((shape) => goWith(shape, leg))
}

/** It has to be disposed of by who made it. */
export const makeSkunkShape = () =>
  join([body(), ...head(), tail(), ...LEGS.flatMap(legOf)])

/** Its joints, before anything is moved. The whole skunk hangs from its body. */
const makeJoints = () => {
  const root = jointAt(0, HIPS.y, HIPS.z)
  const inBody = (y: number, z: number, x = 0) =>
    jointAt(x, y - HIPS.y, z - HIPS.z, root)
  const head = inBody(HEAD.y, HEAD.z - 0.04)
  const tail = inBody(TAIL.y, TAIL.z)
  const tip = jointAt(0, 0, -TAIL.long * TAIL.bends, tail)
  const legs = LEGS.map((leg) => {
    const { x, z } = placeOf(leg)
    return inBody(LEG.top, z, x)
  })
  return {
    ...{ root, head, tail, tip, legs },
    all: [root, head, tail, tip, ...legs],
    roots: [root],
  }
}

/** How a skunk holds itself: angles in radians, and lengths in tiles. */
export type SkunkStance = Readonly<{
  /** Its body: hind part up, and all of it up. */
  tips: number
  rise: number
  roll: number
  /** Its head: down, and to its left. */
  nod: number
  turn: number
  /** Its tail: up from straight behind it, its outer half further, and to its side. */
  tailUp: number
  tipUp: number
  tailAside: number
  /** How far each leg swings forwards, in the order of `LEGS`. */
  legs: readonly number[]
}>

export type SkunkBody = Readonly<{
  mesh: SkinnedMesh
  hold: (stance: SkunkStance) => void
  /** Frees the skunk and its material, but not its shape. */
  dispose: () => void
}>

export const createSkunk = (
  shape: BufferGeometry,
  /** For nothing else, as it bends with its joints from now on. */
  material: Material,
): SkunkBody => {
  const joints = makeJoints()
  const { root, head, tail, tip, legs } = joints
  // Wherever its tail may reach
  const reach = new Sphere(new Vector3(0, 0.3, 0), 1)
  const { mesh, dispose } = bendable(shape, material, joints, reach)
  return {
    mesh,
    hold(stance) {
      root.position.y = HIPS.y + stance.rise
      root.rotation.set(stance.tips, 0, stance.roll)
      head.rotation.set(stance.nod, stance.turn, 0)
      tail.rotation.set(stance.tailUp, stance.tailAside, 0)
      tip.rotation.x = stance.tipUp
      legs.forEach((leg, i) => (leg.rotation.x = -stance.legs[i]))
    },
    dispose,
  }
}
