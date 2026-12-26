import type { BufferGeometry } from "three"
import type { Junk } from "@/src/sim/world"
import {
  block,
  cover,
  join,
  mixed,
  polished,
  rod,
  varnished,
  type Area,
  type Corner3,
} from "@/src/shared/render/shapes"

/*
 * Junk, piece by piece, each around its middle on the floor: old, of dull wood and rusty
 * iron, and more of a wreck in each stage. All of it is too low to hide who stands behind it.
 */

/** How many stages there are: whole, battered, and about to fall apart. */
export const STAGES = 3

/** Of wood that has been down here for years. The first is what most of a piece is made of. */
const WOODS = [
  { body: 0x7d5a41, pale: 0x9b7656, dark: 0x4c3527 },
  { body: 0x6a4a3a, pale: 0x8b6750, dark: 0x3f2c23 },
  { body: 0x8a7355, pale: 0xab9270, dark: 0x57462f },
] as const
type Wood = (typeof WOODS)[number]
/** Where it is freshly broken. */
export const SPLIT = 0xd9b27c
export const RUST = 0x7a4a35
const IRON = 0x4f4a48

/** How much of its place is left free on each side, in tiles. */
const CLEAR = 0.06

type Size = Readonly<{ width: number; depth: number }>
type Look = Readonly<{ wood: Wood; stage: number; seed: number }>

const plank = (
  area: Area,
  bottom: number,
  height: number,
  color: number,
  isUpright = false,
) => varnished(block(area, bottom, height, color, 0.012), isUpright)
const bar = (through: readonly Corner3[], radius: number, color: number) =>
  polished(rod(through, radius, color, 6))

/** A plank that lies about on the floor, turned by so much. */
const fallen = (
  x: number,
  z: number,
  long: number,
  turn: number,
  color: number,
) =>
  plank({ x: -long / 2, z: -0.045, width: long, depth: 0.09 }, 0, 0.035, color)
    .rotateY(turn)
    .translate(x, 0.005, z)

const chairSeat = 0.42

/** A kitchen chair, with its back to the north. */
const chairUp = ({ wood, stage }: Look): BufferGeometry[] => {
  const half = 0.23
  const leg = (x: number, z: number, height: number) =>
    plank(
      { x: x - 0.025, z: z - 0.025, width: 0.05, depth: 0.05 },
      ...([0, height, wood.dark, true] as const),
    )
  const back = [
    ...[-half + 0.02, half - 0.02].map((x) =>
      plank(
        { x: x - 0.025, z: -half - 0.02, width: 0.05, depth: 0.045 },
        ...([chairSeat, 0.46, wood.dark, true] as const),
      ),
    ),
    ...(stage === 0 ? [0.12, 0.33] : [0.33]).map((up) =>
      plank(
        { x: -half, z: -half - 0.015, width: 2 * half, depth: 0.03 },
        ...([chairSeat + up, 0.1, wood.pale] as const),
      ),
    ),
  ].map((shape) =>
    stage === 0
      ? shape
      : // It hangs over backwards.
        shape
          .translate(0, -chairSeat, half)
          .rotateX(-0.45)
          .rotateZ(0.12)
          .translate(0, chairSeat, -half),
  )
  const seat = plank(
    { x: -half - 0.03, z: -half - 0.03, width: 0.52, depth: 0.52 },
    ...([chairSeat - 0.05, 0.05, wood.body] as const),
  )
  const legs = [
    leg(-half + 0.02, -half + 0.02, chairSeat - 0.05),
    leg(half - 0.02, -half + 0.02, chairSeat - 0.05),
    leg(-half + 0.02, half - 0.02, chairSeat - 0.05),
  ]
  if (stage === 0)
    return [
      ...back,
      seat,
      ...legs,
      leg(half - 0.02, half - 0.02, chairSeat - 0.05),
    ]
  if (stage === 1)
    return [
      ...[...back, seat, ...legs].map((shape) => shape.rotateZ(-0.16)),
      fallen(0.24, 0.26, 0.36, 0.5, wood.dark),
      fallen(-0.18, 0.32, 0.3, -0.3, SPLIT),
    ].map((shape) => shape.translate(0, 0.02, 0))
  return [
    seat.translate(0, -0.3, 0).rotateX(0.24),
    legs[0].rotateZ(0.35),
    fallen(0.2, 0.22, 0.38, 0.7, wood.dark),
    fallen(-0.2, 0.26, 0.34, -0.5, wood.pale),
    fallen(0.05, -0.28, 0.44, 0.15, SPLIT),
  ]
}

/** One that is upright, one that fell over, or two with their seats on each other. */
const chair = (_: Size, look: Look): BufferGeometry[] => {
  const kind = look.stage === STAGES - 1 ? 0 : look.seed % 3
  if (kind === 1)
    return chairUp(look).map((shape) =>
      shape
        .translate(0, -0.3, 0)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.26, 0.05),
    )
  const lower = chairUp(look)
  if (kind === 0 || look.stage > 0) return lower
  const upper = chairUp({ ...look, wood: WOODS[(look.seed + 1) % 3] })
  return [
    ...lower,
    ...upper.map((shape) =>
      shape
        .rotateX(Math.PI)
        .rotateY(0.35)
        .translate(0, 2 * chairSeat + 0.01, 0.02),
    ),
  ].map((shape) => shape.scale(0.95, 0.9, 0.95))
}

const WARDROBE = { height: 1.12, foot: 0.08, thick: 0.05 }

/** With two doors to the front, one of which hangs aslant before long. */
const wardrobe = ({ width, depth }: Size, look: Look): BufferGeometry[] => {
  const { wood, stage } = look
  const { height, foot, thick } = WARDROBE
  const wide = width - 2 * CLEAR - 0.04
  const deep = depth - 2 * CLEAR - 0.06
  const [x, z] = [-wide / 2, -deep / 2]
  const tall = height - foot
  const board = (area: Area, bottom: number, high: number, color: number) =>
    plank(area, bottom, high, color, true)
  const sideBoard = (at: number, high: number) =>
    board({ x: at, z, width: thick, depth: deep }, foot, high, wood.body)
  const back = (high: number) =>
    board({ x, z, width: wide, depth: 0.04 }, foot, high, wood.dark)
  const bottom = plank(
    { x, z, width: wide, depth: deep },
    ...([foot, thick, wood.body] as const),
  )
  const feet = [x + 0.04, -x - 0.12].flatMap((at) =>
    [z + 0.03, -z - 0.11].map((far) =>
      plank(
        { x: at, z: far, width: 0.08, depth: 0.08 },
        ...([0, foot, wood.dark] as const),
      ),
    ),
  )
  const leaf = wide / 2 - thick - 0.01
  /** One of its doors, around the hinge at its outer edge. */
  const door = (isLeft: boolean) => {
    const from = isLeft ? 0 : -leaf
    return [
      board(
        { x: from, z: -0.02, width: leaf, depth: 0.04 },
        ...([0, tall - 0.16, wood.pale] as const),
      ),
      ...[0.08, 0.52].map((up) =>
        board(
          { x: from + 0.08, z: 0.012, width: leaf - 0.16, depth: 0.02 },
          ...([up, 0.36, wood.body] as const),
        ),
      ),
      polished(
        block(
          {
            x: isLeft ? leaf - 0.07 : -leaf + 0.03,
            z: 0.02,
            width: 0.04,
            depth: 0.04,
          },
          ...([tall / 2 - 0.04, 0.05, 0xb08a4a, 0.01] as const),
        ),
      ),
    ]
  }
  const hinge = { left: x + thick, right: -x - thick, up: foot + 0.07 }
  const front = -z + 0.005
  const top = plank(
    { x: x - 0.03, z: z - 0.02, width: wide + 0.06, depth: deep + 0.06 },
    ...([height - 0.06, 0.06, wood.pale] as const),
  )
  if (stage === 0)
    return [
      ...[back(tall - 0.06), bottom, top, ...feet],
      ...[sideBoard(x, tall - 0.06), sideBoard(-x - thick, tall - 0.06)],
      ...door(true).map((each) => each.translate(hinge.left, hinge.up, front)),
      ...door(false).map((each) =>
        each.translate(hinge.right, hinge.up, front),
      ),
    ]
  if (stage === 1)
    return [
      ...[back(tall - 0.06), bottom, ...feet],
      ...[sideBoard(x, tall - 0.06), sideBoard(-x - thick, tall - 0.12)],
      top.rotateZ(-0.05).translate(0, -0.03, 0),
      // One door hangs by its lower hinge, and there is a hole in the other.
      ...door(true).map((each) =>
        each
          .rotateZ(-0.13)
          .translate(hinge.left, hinge.up + 0.02, front + 0.02),
      ),
      ...door(false)
        .slice(0, 1)
        .map((each) =>
          each
            .scale(1, 0.55, 1)
            .rotateY(0.35)
            .translate(hinge.right, hinge.up, front),
        ),
      plank(
        { x: 0.12, z: -0.02, width: 0.16, depth: 0.03 },
        ...([0, 0.42, SPLIT, true] as const),
      )
        .rotateZ(0.3)
        .translate(0.1, foot + 0.4, front - 0.05),
    ]
  return [
    ...[back(0.5), bottom, ...feet],
    sideBoard(x, 0.74).rotateZ(0.09),
    sideBoard(-x - thick, 0.4).rotateZ(-0.1),
    // Its doors and its top lie in it.
    top.rotateZ(0.22).translate(0.05, -0.62, 0.02),
    ...door(true)
      .slice(0, 1)
      .map((each) =>
        each
          .rotateX(-1.1)
          .rotateY(0.3)
          .translate(x + 0.2, foot + 0.08, 0.3),
      ),
    plank(
      { x: -0.05, z: -0.05, width: 0.1, depth: 0.04 },
      ...([0, 0.62, SPLIT, true] as const),
    )
      .rotateZ(-0.5)
      .translate(-0.15, foot, -0.1),
  ].map((shape) => shape.scale(0.94, 1, 0.94))
}

const BED = { head: 0.92, foot: 0.58, rail: 0.3 }

/** An iron one with slats of wood, whose head is to the north. */
const bedframe = ({ width, depth }: Size, look: Look): BufferGeometry[] => {
  const { wood, stage, seed } = look
  const iron = seed % 2 === 0 ? IRON : RUST
  const [x, z] = [-width / 2 + 0.16, -depth / 2 + 0.16]
  /** The head or the foot of it, which stands up at the middle of everything. */
  const end = (height: number, bars: number) => [
    bar(
      [
        [x, 0, 0],
        [x, height, 0],
      ],
      0.04,
      iron,
    ),
    bar(
      [
        [-x, 0, 0],
        [-x, height, 0],
      ],
      0.04,
      iron,
    ),
    bar(
      [
        [x, height - 0.03, 0],
        [-x, height - 0.03, 0],
      ],
      0.035,
      iron,
    ),
    bar(
      [
        [x, 0.24, 0],
        [-x, 0.24, 0],
      ],
      0.028,
      iron,
    ),
    ...Array.from({ length: bars }, (_, i) => {
      const at = x + ((i + 1) * -2 * x) / (bars + 1)
      return bar(
        [
          [at, 0.24, 0],
          [at, height - 0.03, 0],
        ],
        0.018,
        iron,
      )
    }),
  ]
  const rail = (at: number) =>
    bar(
      [
        [at, BED.rail, z],
        [at, BED.rail, -z],
      ],
      0.034,
      iron,
    )
  const slat = (i: number, color: number = wood.body) =>
    plank(
      { x, z: z + 0.14 + i * 0.27, width: -2 * x, depth: 0.13 },
      ...([BED.rail, 0.035, color] as const),
    )
  const slats = [0, 1, 2, 3, 4]
  if (stage === 0)
    return [
      ...end(BED.head, 6).map((each) => each.translate(0, 0, z)),
      ...end(BED.foot, 6).map((each) => each.translate(0, 0, -z)),
      ...[rail(x), rail(-x)],
      ...slats.map((i) => slat(i, i % 2 ? wood.body : wood.pale)),
    ]
  if (stage === 1)
    return [
      ...end(BED.head, 5).map((each) => each.rotateX(-0.2).translate(0, 0, z)),
      ...end(BED.foot, 3).map((each) =>
        each.rotateZ(0.05).rotateX(0.12).translate(0, 0, -z),
      ),
      ...[rail(x), rail(-x)],
      ...[slat(0), slat(3, wood.pale)],
      // Two are broken, with their ends on the floor.
      ...[1, 2].map((i) =>
        plank(
          { x: 0, z: z + 0.14 + i * 0.27, width: 0.8, depth: 0.13 },
          ...([0, 0.035, i === 1 ? SPLIT : wood.body] as const),
        )
          .rotateZ(0.36)
          .translate(i === 1 ? x : -0.1, 0.01, 0),
      ),
    ]
  return [
    ...end(BED.head, 3).map((each) =>
      each
        .rotateX(-1)
        .rotateY(0.1)
        .translate(0, 0.03, z + 0.55),
    ),
    rail(x).rotateX(0.1).translate(0, -0.18, 0),
    rail(-x).rotateY(0.25).translate(-0.2, -0.27, 0),
    ...[
      fallen(-0.3, 0.3, 0.9, 0.4, wood.body),
      fallen(0.3, 0.5, 0.8, -0.5, SPLIT),
      fallen(0.1, 0.1, 0.9, 1.2, wood.pale),
    ],
  ]
}

const SHAPES = { chair, wardrobe, bedframe } as const satisfies Record<
  Junk["kind"],
  (size: Size, look: Look) => BufferGeometry[]
>

/** How far each kind is turned at the most, as somebody just left it there. */
const TURNED = { chair: 0.5, wardrobe: 0.035, bedframe: 0.05 } as const

/**
 * One piece around its middle, in one of its stages. One that is deeper than it is wide has
 * its front to the east.
 */
export const junkShape = (
  kind: Junk["kind"],
  { width, depth }: Size,
  seed: number,
  stage: number,
): BufferGeometry => {
  const isTurned = depth > width
  const size = isTurned ? { width: depth, depth: width } : { width, depth }
  const askew = TURNED[kind] * (((seed * 7) % 5) / 2 - 1)
  const shape = join(
    SHAPES[kind](size, { wood: WOODS[seed % WOODS.length], stage, seed }),
  )
  return shape.rotateY((isTurned ? Math.PI / 2 : 0) + askew)
}

/** A bit of wood or metal that flies off, a tile long, to be scaled. */
export const splinter = (color: number) =>
  cover(
    block(
      { x: -0.5, z: -0.5, width: 1, depth: 1 },
      ...([-0.5, 1, color, 0] as const),
    ),
    ...(["plain", 0] as const),
  )
export const SPLINTERS = {
  wood: [WOODS[0].body, SPLIT, WOODS[2].pale, mixed(SPLIT, WOODS[1].dark, 0.5)],
  metal: [IRON, RUST],
} as const
