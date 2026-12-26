import {
  Sphere,
  Vector3,
  type BufferGeometry,
  type Material,
  type SkinnedMesh,
} from "three"
import { goingWith, jointAt, lying, tint } from "./animals"
import { bendable } from "@/src/shared/render/bendable"
import { lump } from "@/src/shared/render/bodies"
import { smooth } from "@/src/shared/render/easing"
import { cover, join, mixed, rod } from "@/src/shared/render/shapes"
import { SIDES, signOf, type Side } from "@/src/shared/render/stance"

/*
 * An enormous dog, of the kind that comes with a barrel: brown and white, all fur and
 * tongue, and as tall as a person's chest. Like the goose he is a single mesh with joints.
 */

const WHITE = 0xf4ead8
const BROWN = 0x9a5426
const DARK = 0x4a2a1a
const NOSE = 0x1c1412
const TONGUE = 0xe8788a
const COLLAR = 0xb3262e
const BRASS = 0xeab94e

/** Where things are on him while he stands. */
const HEAD = { y: 0.75, z: 0.38 }
const JAW = { y: 0.67, z: 0.46 }
const TAIL = { y: 0.56, z: -0.36 }
const LEG = { x: 0.12, top: 0.38, front: 0.2, hind: -0.26 }
/** How far down his body goes as he lies, and his head besides. */
const LIES = { body: 0.24, head: 0.13 }

const ENDS = ["front", "hind"] as const
type End = (typeof ENDS)[number]
const legOf = (side: Side, end: End) => `${side} ${end}` as const
type Joint =
  "body" | "head" | "jaw" | "eyes" | "tail" | ReturnType<typeof legOf>
const LEGS = SIDES.flatMap((side) => ENDS.map((end) => legOf(side, end)))
const JOINTS: readonly Joint[] = [
  ...(["body", "head", "jaw", "eyes", "tail"] as const),
  ...LEGS,
]
const goWith = goingWith<Joint>(JOINTS)
const ROUND = { sides: 14, rings: 10 }

const body = () => [
  goWith(
    tint(
      lying(
        [
          [-0.4, 0.52, 0, 0],
          [-0.38, 0.51, 0.1, 0.11],
          [-0.25, 0.49, 0.17, 0.17],
          [-0.05, 0.48, 0.175, 0.165],
          [0.15, 0.49, 0.185, 0.19],
          [0.28, 0.54, 0.16, 0.19],
          [0.37, 0.63, 0.11, 0.13],
          [0.42, 0.68, 0, 0],
        ],
        [16, 16],
        BROWN,
      ),
      // A brown saddle over a white belly and breast
      (x, y, z) =>
        mixed(
          WHITE,
          BROWN,
          smooth((y - 0.46 + 0.15 * Math.sin(9 * z + 14 * x) * 0.3) / 0.07) *
            smooth((0.3 - z) / 0.1),
        ),
    ),
    "body",
  ),
  goWith(
    rod(
      Array.from({ length: 9 }, (_, i) => {
        const round = (2 * Math.PI * i) / 8
        const [x, up] = [Math.sin(round) * 0.137, Math.cos(round) * 0.137]
        return [x, 0.625 + 0.72 * up, 0.33 - 0.55 * up] as const
      }),
      ...([0.022, COLLAR, 24] as const),
    ),
    "body",
  ),
  goWith(
    cover(lump([0, 0.5, 0.43], [0.03, 0.035, 0.014], BRASS), "plain", 1),
    "body",
  ),
]

const head = () => {
  const { y, z } = HEAD
  const own = [
    tint(
      lump([0, y, z], [0.135, 0.135, 0.14], BROWN, ROUND),
      // White between his eyes
      (x) => mixed(WHITE, BROWN, smooth((Math.abs(x) - 0.02) / 0.03)),
    ),
    lump([0, y - 0.05, z + 0.14], [0.085, 0.065, 0.11], WHITE, ROUND),
    cover(
      lump([0, y - 0.01, z + 0.245], [0.036, 0.027, 0.024], NOSE),
      "plain",
      0.7,
    ),
  ]
  const sides = SIDES.flatMap((side) => {
    const sign = signOf(side)
    return [
      lump([sign * 0.135, y - 0.02, z - 0.03], [0.035, 0.115, 0.07], DARK, {
        tilt: sign * 0.2,
      }),
      // What hangs over both sides of his mouth
      lump([sign * 0.055, y - 0.095, z + 0.15], [0.036, 0.05, 0.07], WHITE),
      lump([sign * 0.062, y + 0.075, z + 0.112], [0.03, 0.011, 0.014], DARK, {
        tilt: -sign * 0.25,
      }),
    ]
  })
  const eyes = SIDES.map((side) =>
    cover(
      lump(
        [signOf(side) * 0.06, y + 0.035, z + 0.122],
        [0.02, 0.025, 0.014],
        NOSE,
      ),
      ...(["plain", 1] as const),
    ),
  )
  const jaw = [
    lump([0, JAW.y - 0.012, JAW.z + 0.055], [0.055, 0.02, 0.08], WHITE),
    lump([0, JAW.y + 0.002, JAW.z + 0.085], [0.034, 0.012, 0.08], TONGUE),
  ]
  return [
    ...[...own, ...sides].map((shape) => goWith(shape, "head")),
    ...eyes.map((shape) => goWith(shape, "eyes")),
    ...jaw.map((shape) => goWith(shape, "jaw")),
  ]
}

const tail = () =>
  goWith(
    tint(
      rod(
        [
          [0, TAIL.y, TAIL.z + 0.03],
          [0, TAIL.y + 0.06, TAIL.z - 0.1],
          [0, TAIL.y + 0.17, TAIL.z - 0.17],
          [0, TAIL.y + 0.28, TAIL.z - 0.15],
        ],
        ...([0.042, BROWN] as const),
      ),
      (_, y) => mixed(BROWN, WHITE, smooth((y - TAIL.y - 0.16) / 0.06)),
    ),
    "tail",
  )

const leg = (side: Side, end: End) => {
  const [x, z] = [signOf(side) * LEG.x, LEG[end]]
  const thigh = end === "hind" ? 0.085 : 0.066
  return [
    lump([x, LEG.top - 0.02, z], [0.062, 0.13, thigh], BROWN),
    lump([x, 0.17, z], [0.046, 0.16, 0.05], WHITE),
    // Paws like plates
    lump([x, 0.038, z + 0.025], [0.06, 0.038, 0.08], WHITE),
  ].map((shape) => goWith(shape, legOf(side, end)))
}

/** It has to be disposed of by who made it. */
export const makeDogShape = () =>
  join([
    ...body(),
    ...head(),
    tail(),
    ...SIDES.flatMap((side) => ENDS.flatMap((end) => leg(side, end))),
  ])

/** How he holds himself. Lengths are in tiles, and angles in radians. */
export type DogStance = Readonly<{
  /** From 0, on his feet, to 1, lying. */
  down: number
  /** How far his front is up off the floor, as he barks. */
  hop: number
  /** Which way his head is: to his left, and down. */
  turn: number
  nod: number
  /** From 0, shut, to 1. */
  gape: number
  /** How far to his left his tail is. */
  wag: number
  /** How far ahead each pair of legs across is, and the other pair behind. */
  stride: number
}>

export type DogBody = Readonly<{
  mesh: SkinnedMesh
  /** Puts his joints this way. */
  hold: (stance: DogStance) => void
  /** Frees him and his material, but not his shape. */
  dispose: () => void
}>

export const createDog = (
  shape: BufferGeometry,
  /** For no other animal, as it bends with his joints from now on. */
  material: Material,
): DogBody => {
  const body = jointAt(0, 0, 0)
  const head = jointAt(0, HEAD.y, HEAD.z - 0.05, body)
  const inHead = (y: number, z: number) =>
    jointAt(0, y - HEAD.y, z - HEAD.z + 0.05, head)
  const jaw = inHead(JAW.y, JAW.z)
  const eyes = inHead(HEAD.y + 0.035, HEAD.z + 0.122)
  const tail = jointAt(0, TAIL.y, TAIL.z, body)
  const legs = SIDES.flatMap((side) =>
    ENDS.map((end) => ({
      end,
      // Those across from each other go together.
      sign: (side === "left") === (end === "front") ? 1 : -1,
      joint: jointAt(signOf(side) * LEG.x, LEG.top, LEG[end], body),
    })),
  )
  const all = [body, head, jaw, eyes, tail, ...legs.map(({ joint }) => joint)]
  const reach = new Sphere(new Vector3(0, 0.45, 0), 1)
  const joints = { all, roots: [body] }
  const { mesh, dispose } = bendable(shape, material, joints, reach)
  return {
    mesh,
    hold({ down, hop, turn, nod, gape, wag, stride }) {
      body.position.y = hop - LIES.body * down
      body.rotation.x = -0.9 * hop
      head.position.y = HEAD.y - LIES.head * down
      head.rotation.set(nod, turn, 0)
      jaw.rotation.x = 0.7 * gape
      eyes.scale.y = Math.max(0.12, 1 - down)
      tail.rotation.set(-0.9 * down, 0, wag)
      for (const { end, sign, joint } of legs) {
        const folded = end === "front" ? -1.5 : -1.35
        joint.rotation.x = folded * down + (1 - down) * sign * stride
        joint.position.y = LEG.top - 0.03 * down
      }
    },
    dispose,
  }
}
