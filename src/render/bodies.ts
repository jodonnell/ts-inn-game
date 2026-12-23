import { Color, SphereGeometry, type BufferGeometry } from "three"
import { moveWith, type Joint } from "./figures"
import {
  block,
  BRASS,
  cover,
  paint,
  polished,
  spindle,
  surface,
  type Corner,
  type Corner3,
} from "./shapes"
import { BODY, SIDES, signOf } from "./stance"

/*
 * What people are put together from: hands, clothes and shoes. Their heads
 * are in `heads.ts`, and who wears what is in `people.ts`.
 */

/** Shades of a colour: darker below 1. */
export const shade = (color: number, by: number) =>
  new Color(color).multiplyScalar(by).getHex()
export const blend = (one: number, other: number, share: number) =>
  new Color(one).lerp(new Color(other), share).getHex()

type Sizes = readonly [x: number, y: number, z: number]
/**
 * A lump of these sizes from its middle: tilted over, then leant back, and then
 * turned to the side.
 */
export const lump = (
  [x, y, z]: Corner3,
  [wide, tall, deep]: Sizes,
  color: number,
  { turn = 0, tilt = 0, back = 0, sides = 9, rings = 6 } = {},
) =>
  paint(
    new SphereGeometry(1, sides, rings)
      .scale(wide, tall, deep)
      .rotateZ(tilt)
      .rotateX(-back)
      .rotateY(turn)
      .translate(x, y, z),
    color,
  )

/** Clothes by how far they are from the middle at each height, from the hem up. */
export type Cut = readonly Corner[]
/** Bodies are less deep than they are wide. */
const DEEP = 0.86
const widthAt = (cut: Cut, height: number) => {
  const next = cut.findIndex(([, y]) => y >= height)
  if (next <= 0) return cut.at(next)![0]
  const [[from, low], [to, high]] = [cut[next - 1], cut[next]]
  return from + ((to - from) * (height - low)) / (high - low)
}
/** A place on clothes, so far round to their left from the front. */
export const onCut = (
  cut: Cut,
  round: number,
  height: number,
  out = 0,
): Corner3 => {
  const far = widthAt(cut, height) + out
  return [Math.sin(round) * far, height, Math.cos(round) * far * DEEP]
}
export const bodice = (cut: Cut, color: number) =>
  spindle({ x: 0, z: 0 }, cut, color, 16).scale(1, 1, DEEP)
/**
 * A piece of cloth on clothes. `at` says where its points are, round the body
 * and up, for `u` to their left and `v` up, both from 0 to 1.
 */
export const piece = (
  cut: Cut,
  [columns, rows]: readonly [number, number],
  at: (u: number, v: number) => readonly [round: number, height: number],
  out: number,
  color: number,
) => surface(columns, rows, (u, v) => onCut(cut, ...at(u, v), out), color)

const within = (share: number) => Math.min(1, Math.max(0, share))
export const between = (from: number, to: number, share: number) =>
  from + (to - from) * share

/** A narrow jacket, down to the hips. */
export const SUIT: Cut = [
  [0, 0.32],
  [0.1, 0.318],
  [0.112, 0.335],
  [0.105, 0.42],
  [0.094, 0.52],
  [0.093, 0.62],
  [0.085, 0.69],
  [0.058, 0.735],
  [0.034, 0.76],
  [0.032, 0.8],
]

type Limb = Readonly<{
  /** What each side of it is called, in `Joint`. */
  joints: Readonly<Record<"left" | "right", readonly [Joint, Joint]>>
  x: number
  /** How high the elbow or knee is. */
  bends: number
}>
export const ARM: Limb = {
  joints: {
    left: ["leftArm", "leftForearm"],
    right: ["rightArm", "rightForearm"],
  },
  x: BODY.shoulder.x,
  bends: BODY.shoulder.y - BODY.arm.upper,
}
const LEG: Limb = {
  joints: {
    left: ["leftThigh", "leftShin"],
    right: ["rightThigh", "rightShin"],
  },
  x: BODY.hip.x,
  bends: BODY.hip.y - BODY.leg.upper,
}
/** How far up and down from it the cloth goes round a bend. */
const SOFT = 0.05

/** Both arms or legs, made for the left and the same on the right. */
export const limbs = (
  { joints, x, bends }: Limb,
  make: (x: number, sign: 1 | -1) => readonly BufferGeometry[],
) =>
  SIDES.flatMap((side) =>
    make(signOf(side) * x, signOf(side)).map((shape) =>
      moveWith(shape, (_, height) => {
        const [upper, lower] = joints[side]
        const part = within((bends + SOFT - height) / (2 * SOFT))
        return [
          [upper, 1 - part],
          [lower, part],
        ]
      }),
    ),
  )

export const HAND = BODY.shoulder.y - BODY.arm.upper - BODY.arm.lower
export const sleeve = (
  x: number,
  width: number,
  color: number,
  end = HAND + 0.03,
) =>
  spindle(
    { x, z: 0 },
    [
      [width * 0.8, end],
      [width * 0.95, end + 0.005],
      [width * 0.9, between(end, ARM.bends, 0.5)],
      [width * 0.95, ARM.bends - 0.03],
      [width * 0.95, ARM.bends],
      [width, ARM.bends + 0.05],
      [width * 1.1, BODY.shoulder.y - 0.03],
      [width * 0.9, BODY.shoulder.y + 0.015],
      [0, BODY.shoulder.y + 0.03],
    ],
    ...([color, 10] as const),
  )
/** A mitten of a hand, with its thumb ahead. */
export const hand = (x: number, sign: number, color: number) => [
  lump([x, HAND - 0.012, 0], [0.046, 0.056, 0.052], color, {
    ...{ sides: 10, rings: 7 },
  }),
  lump([x - sign * 0.026, HAND + 0.012, 0.042], [0.019, 0.034, 0.02], color, {
    ...{ back: -0.6, tilt: sign * 0.35, sides: 8, rings: 6 },
  }),
]
/** A band round a wrist. */
export const cuff = (x: number, wide: number, color: number, tall = 0.024) =>
  spindle(
    { x, z: 0 },
    [
      [wide * 0.8, HAND + 0.034],
      [wide, HAND + 0.038],
      [wide, HAND + 0.034 + tall],
      [wide * 0.7, HAND + 0.04 + tall],
    ],
    ...([color, 10] as const),
  )
export const trouserLegs = (color: number, width = 0.038) =>
  limbs(LEG, (x) => [
    spindle(
      { x, z: 0 },
      [
        [width * 0.8, 0.05],
        [width * 0.9, 0.055],
        [width * 0.86, 0.13],
        [width * 0.95, 0.21],
        [width * 1.05, 0.3],
        [width, 0.37],
        [0, 0.385],
      ],
      ...([color, 10] as const),
    ),
  ])
/** Round and far too big for them, flat underneath. */
export const shoes = (color: number, gloss: number, size = 1) =>
  SIDES.flatMap((side) => {
    const x = signOf(side) * (BODY.hip.x + 0.014)
    const sole = lump(
      [0, 0, 0],
      [0.056 * size, 0.062 * size, 0.095 * size],
      ...([color, { sides: 12, rings: 9 }] as const),
    )
    const places = sole.getAttribute("position")
    for (let i = 0; i < places.count; i += 1) {
      const y = places.getY(i)
      if (y < -0.02) places.setY(i, -0.02 + 0.2 * (y + 0.02))
    }
    // It stands on its lowest part.
    const under = 0.02 + 0.2 * (0.062 * size - 0.02)
    return [
      sole.translate(x, under, 0.036),
      lump([x, 0.062 * size, -0.004], [0.041, 0.034, 0.044], color, {
        ...{ sides: 10, rings: 6 },
      }),
    ].map((shape) => moveWith(cover(shape, "plain", gloss), `${side}Foot`))
  })

export const withBody = (shapes: readonly BufferGeometry[]) =>
  shapes.map((shape) => moveWith(shape, "body"))
export const withHead = (shapes: readonly BufferGeometry[]) =>
  shapes.map((shape) =>
    // Parts of the face have their own.
    shape.hasAttribute("skinIndex") ? shape : moveWith(shape, "head"),
  )

/** The skirt of a long coat gives way to the legs, and the rest goes by the body. */
export const withCoat = (shapes: readonly BufferGeometry[]) =>
  shapes.map((shape) =>
    moveWith(shape, (x, height) => {
      const gives = 0.8 * within((BODY.hip.y + 0.04 - height) / 0.24)
      const left = within(0.5 + x / 0.2)
      return [
        ["body", 1 - gives],
        ["leftThigh", gives * left],
        ["rightThigh", gives * (1 - left)],
      ]
    }),
  )

/** A brass name badge on the chest, to their left. */
export const badge = (cut: Cut) => {
  const [x, y, z] = onCut(cut, 0.62, 0.635, 0.008)
  return polished(
    block(
      { x: -0.045, z: -0.012, width: 0.09, depth: 0.024 },
      -0.02,
      0.04,
      BRASS,
      0.012,
    )
      .rotateY(0.62)
      .translate(x, y, z),
  )
}

/** Two sides that meet in a point below the chin, as wide as this above. */
export const neckline = (
  cut: Cut,
  bottom: number,
  top: number,
  wide: number,
  out: number,
  color: number,
) =>
  piece(
    cut,
    [4, 4],
    (u, v) => [(2 * u - 1) * wide * (0.04 + 0.96 * v), between(bottom, top, v)],
    out,
    color,
  )
