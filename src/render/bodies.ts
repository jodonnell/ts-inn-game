import {
  CatmullRomCurve3,
  Color,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from "three"
import { moveWith, type Joint } from "./figures"
import {
  block,
  BRASS,
  cover,
  paint,
  polished,
  rod,
  spindle,
  surface,
  type Corner,
  type Corner3,
} from "./shapes"
import { BODY, FACE, HEAD, onFace, SIDES, signOf } from "./stance"

/*
 * What people are put together from: heads with a face, hair, hands, clothes
 * and shoes. See `people.ts` for who wears what.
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
  spindle({ x: 0, z: 0 }, cut, color, 18).scale(1, 1, DEEP)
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

export const SUIT: Cut = [
  [0, 0.27],
  [0.175, 0.262],
  [0.2, 0.29],
  [0.197, 0.38],
  [0.182, 0.47],
  [0.193, 0.58],
  [0.19, 0.67],
  [0.158, 0.745],
  [0.095, 0.8],
  [0.06, 0.84],
]

/** The head, and a face that looks ahead. */
export const face = (skin: number, brow: number, browTilt: number) => {
  const parts: BufferGeometry[] = [
    lump(
      [0, HEAD.y, 0],
      [HEAD.radius, HEAD.radius * HEAD.squash, HEAD.radius],
      skin,
      { sides: 22, rings: 11 },
    ),
    // The nose
    lump(
      onFace(0, -0.13, 0.008),
      [0.036, 0.03, 0.036],
      blend(skin, 0xd06a50, 0.22),
      {
        rings: 6,
      },
    ),
  ]
  for (const side of SIDES) {
    const sign = signOf(side)
    const at = (turn: number, up: number, out: number) =>
      onFace(sign * turn, up, out)
    const { eye, brow: over } = FACE
    const eyes = [
      cover(
        lump(at(eye.turn, eye.up, -0.014), [0.032, 0.048, 0.026], 0x241d22, {
          turn: sign * eye.turn,
        }),
        ...(["plain", 1] as const),
      ),
      // A glint, on the same side of both
      lump(
        onFace(sign * eye.turn + 0.035, 0.035, 0.011),
        [0.009, 0.011, 0.007],
        0xffffff,
        { sides: 5, rings: 4 },
      ),
    ]
    parts.push(
      ...eyes.map((shape) => moveWith(shape, "eyes")),
      lump(
        at(0.6, -0.25, -0.014),
        [0.05, 0.034, 0.02],
        blend(skin, 0xe8604e, 0.32),
        { turn: sign * 0.6, sides: 8, rings: 4 },
      ),
      lump(
        [sign * HEAD.radius * 0.98, HEAD.y - 0.02, 0],
        [0.032, 0.052, 0.042],
        shade(skin, 0.9),
        {
          rings: 5,
        },
      ),
      moveWith(
        rod(
          [
            at(over.turn - 0.15, 0.2 + browTilt, 0.004),
            at(over.turn, over.up, 0.004),
            at(over.turn + 0.15, 0.2 - browTilt, 0.004),
          ],
          ...([0.013, brow, 4] as const),
        ),
        `${side}Brow`,
      ),
    )
  }
  return [...parts, gape()]
}

/** Goes up and down with the corners of the mouth: wholly so far to the side. */
export const withCorners = (shape: BufferGeometry, wide: number) =>
  moveWith(shape, (x) => {
    const part = within(Math.abs(x) / wide)
    return [
      ["head", 1 - part],
      ["corners", part],
    ]
  })

export const mouth = (skin: number, smile: number) => {
  const { turn, up } = FACE.mouth
  const shape = rod(
    [
      onFace(-turn, up + 0.03 + smile, 0.004),
      onFace(0, up, 0.005),
      onFace(turn, up + 0.03 + smile, 0.004),
    ],
    ...([0.012, blend(shade(skin, 0.3), 0x8a2430, 0.4), 6] as const),
  )
  return [withCorners(shape, 0.042)]
}

/** The mouth when it is open. */
const gape = () => {
  const { up } = FACE.mouth
  const shape = lump(onFace(0, up, 0), [0.036, 0.046, 0.012], 0x5a1f22, {
    ...{ sides: 7, rings: 4 },
    back: up,
  })
  return moveWith(shape, "gape")
}

type Combed = Readonly<{
  radius: number
  squash?: number
  /** How much of the ball it covers from its crown: 1 is all of it. */
  covers: number
  locks: number
  /** How deep the grooves between locks are. */
  deep: number
  /** How far the locks turn on their way from the crown (radians). */
  swirl?: number
  rows?: number
}>

/** A ball of hair, or part of one, in locks that all start at its crown. */
export const combed = (
  color: number,
  {
    radius,
    squash = HEAD.squash,
    covers,
    locks,
    deep,
    swirl = 0,
    rows = 7,
  }: Combed,
) => {
  const each = 3
  const columns = locks * each
  const tones = [color, shade(color, 1.35), shade(color, 0.82), color]
  return surface(
    columns,
    rows,
    (u, v) => {
      const inGroove = Math.round(u * columns) % each === 0
      // The tips of the locks reach further than the grooves between them.
      const tip = v === 0 && inGroove ? 0.05 : 0
      const down = (1 - v) * Math.PI * (covers - tip)
      const full = Math.min(1, 0.45 + 2.5 * v) * Math.min(1, 2.5 * (1 - v))
      const far = radius + (inGroove ? -deep : 0) * full
      // Its edge turns in, to lie on the head
      const out = far - (v === 0 ? 0.6 * deep : 0)
      const round = u * 2 * Math.PI + swirl * (1 - v)
      return [
        out * Math.sin(down) * Math.sin(round),
        out * Math.cos(down) * squash,
        out * Math.sin(down) * Math.cos(round),
      ]
    },
    (u) => tones[Math.floor(u * locks) % tones.length],
  )
}

/** Hair over the top and back of the head: tipped back, off the face. */
export const headOfHair = (
  color: number,
  {
    thick,
    tip,
    aside = 0,
    ...rest
  }: Omit<Combed, "radius"> &
    Readonly<{ thick: number; tip: number; aside?: number }>,
) =>
  combed(color, { radius: HEAD.radius + thick, ...rest })
    .rotateX(-tip)
    .rotateZ(-aside)
    .translate(0, HEAD.y, 0)

/** A lock of hair along the head through these places, to a point at its end. */
export const lock = (
  through: readonly (readonly [turn: number, up: number, out: number])[],
  wide: number,
  color: number,
) => {
  const line = new CatmullRomCurve3(
    through.map((place) => new Vector3(...onFace(...place))),
  )
  const [rows, sides] = [7, 6]
  const middle = new Vector3(0, HEAD.y, 0)
  const spine = Array.from({ length: rows + 1 }, (_, row) => {
    const at = line.getPoint(row / rows)
    const out = at.clone().sub(middle).normalize()
    const aside = line
      .getTangent(row / rows)
      .cross(out)
      .normalize()
    // Closed at its root, and fullest soon after it
    const full = Math.sin(Math.PI * (row / rows) ** 0.6)
    return { at, out, aside, full: Math.max(0, full) }
  })
  return surface(
    sides,
    rows,
    (u, v) => {
      const { at, out, aside, full } = spine[Math.round(v * rows)]
      const turn = u * 2 * Math.PI
      const spot = at
        .clone()
        .addScaledVector(aside, wide * full * Math.cos(turn))
        .addScaledVector(out, -0.55 * wide * full * Math.sin(turn))
      return [spot.x, spot.y, spot.z]
    },
    color,
  )
}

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
  end = HAND + 0.05,
) =>
  spindle(
    { x, z: 0 },
    [
      [width * 0.8, end],
      [width * 0.92, end + 0.005],
      [width * 0.88, between(end, ARM.bends, 0.5)],
      // Creased inside the elbow
      [width * 0.99, ARM.bends - 0.03],
      [width * 0.9, ARM.bends],
      [width, ARM.bends + 0.07],
      [width, BODY.shoulder.y - 0.02],
      [width * 0.85, BODY.shoulder.y + 0.025],
      [width * 0.5, BODY.shoulder.y + 0.052],
      [0, BODY.shoulder.y + 0.06],
    ],
    ...([color, 10] as const),
  )
export const hand = (x: number, sign: number, skin: number) => [
  lump([x, HAND + 0.006, 0], [0.04, 0.05, 0.05], skin, { sides: 9, rings: 6 }),
  // Three fingers, a little bent
  ...[-0.031, 0, 0.031].map((ahead) =>
    lump(
      [x - sign * 0.006, HAND - 0.042 + 6 * ahead ** 2, ahead],
      [0.02, 0.034, 0.0165],
      skin,
      { tilt: sign * -0.2, sides: 6, rings: 5 },
    ),
  ),
  // The thumb, ahead
  lump([x - sign * 0.02, HAND + 0.012, 0.047], [0.018, 0.032, 0.02], skin, {
    ...{ back: -0.35, sides: 6, rings: 5 },
  }),
]
export const trouserLegs = (color: number, width = 0.078) =>
  limbs(LEG, (x) => [
    spindle(
      { x, z: 0 },
      [
        [0.05, 0.05],
        [width * 0.94, 0.052],
        [width * 0.9, 0.13],
        [width * 0.96, 0.22],
        [width, 0.32],
        [width * 0.6, 0.39],
        [0, 0.4],
      ],
      ...([color, 10] as const),
    ),
  ])
export const shoes = (color: number, gloss: number, size = 1) =>
  SIDES.map((side) => {
    const wide = 0.135 * size
    const shape = block(
      {
        ...{
          x: signOf(side) * (BODY.hip.x + 0.008) - wide / 2,
          z: -0.075 * size,
        },
        ...{ width: wide, depth: 0.225 * size },
      },
      0,
      0.085 * size,
      color,
      0.042,
    )
    return moveWith(cover(shape, "plain", gloss), `${side}Foot`)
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
  const [x, y, z] = onCut(cut, 0.62, 0.635, 0.006)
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
