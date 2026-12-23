import { PlaneGeometry, TorusGeometry, type BufferGeometry } from "three"
import { MOULDING, TRIM } from "./panelling"
import {
  ball,
  block,
  BRASS,
  cover,
  cutout,
  paint,
  polished,
  spindle,
  surface,
  type Area,
  type Corner,
} from "./shapes"
import { WALL_THICKNESS } from "./view"
import { archOf, DOOR, frontPanes, type DoorPlace } from "./walls"

/*
 * The doors of the inn: round arches of mahogany with thick frames and big
 * brass knobs.
 */

const WOOD = { rim: 0x7a4030, plank: 0x5f3127, gap: 0x2e1712, kick: 0x6d382b }
/** The front door is of a warmer wood than any other, around its glass. */
const FRONT = { rim: 0x8c4a30, panel: 0x733a27, glass: 0x8fb4c6 }
/** Of a doorway, where nothing behind it is drawn. */
const DARK = 0x0a0705
/** Behind a porthole. */
const PORT = 0x9fb0ae

const wooden = (shape: BufferGeometry) => cover(shape, "wood", 0.6, true)
const painted = (shape: BufferGeometry) => cover(shape, "plain", 0.5)

const half = DOOR.width / 2

type Spot = Readonly<{ x: number; z: number }>

/** How far a frame comes out at each share of the way across it: it is round. */
const ROUND: readonly Corner[] = [
  [0, 0],
  [0.02, 0.6],
  [0.12, 0.92],
  [0.3, 1],
  [0.7, 1],
  [0.88, 0.92],
  [0.98, 0.6],
  [1, 0],
]

/**
 * A band along an arch, from the floor up, over and down again: from `inner` to
 * `outer` tiles past the opening of a door. Its section goes through these
 * points: how far across it, and how far out.
 */
const band = (
  { x, z }: Spot,
  [inner, outer]: readonly [number, number],
  section: readonly Corner[],
  color: number,
  { bottom = 0, topInner = inner }: { bottom?: number; topInner?: number } = {},
) => {
  const [inside, outside] = [
    { arch: archOf(inner, topInner), aside: half + inner },
    { arch: archOf(outer), aside: half + outer },
  ].map(({ arch, aside }): Corner[] => [
    [-aside, bottom],
    ...arch,
    [aside, bottom],
  ])
  const [along, over] = [inside.length - 1, section.length - 1]
  return surface(
    along,
    over,
    (u, v) => {
      const i = Math.round(u * along)
      const [across, away] = section[Math.round(v * over)]
      const [[x1, y1], [x2, y2]] = [inside[i], outside[i]]
      return [x + x1 + (x2 - x1) * across, y1 + (y2 - y1) * across, z + away]
    },
    color,
  )
}

/** The arch of a door this much larger, as a board that stands on the floor. */
const arched = (
  { x, z }: Spot,
  by: number,
  [bottom, depth]: readonly [number, number],
  color: number,
) =>
  cutout(
    [
      [x - half - by, bottom],
      ...archOf(by).map(([aside, up]): Corner => [x + aside, up]),
      [x + half + by, bottom],
    ],
    ...([z, depth, color] as const),
  )

const out = (section: readonly Corner[], depth: number) =>
  section.map(([across, share]): Corner => [across, share * depth])

/** The frame of a door in a wall that faces south, around this spot of it. */
export const frameShapes = (middle: number, z: number, isFront: boolean) => {
  const { height, frame } = DOOR
  const at = { x: middle, z }
  const deep = isFront ? 0.15 : 0.12
  const foot = (side: number) =>
    block(
      {
        x: middle + side * (half + frame / 2) - frame / 2 - 0.015,
        ...{ z, width: frame + 0.03, depth: deep + 0.02 },
      },
      ...([0, 0.2, TRIM, 0.03] as const),
    )
  // Up to the moulding, or the wall between would be a line of dots
  const [low, high] = [height + 0.03, MOULDING]
  const keystone = cutout(
    [
      [middle - 0.075, low],
      [middle + 0.075, low],
      [middle + 0.12, high],
      [middle - 0.12, high],
    ],
    ...([z, deep + 0.015, TRIM] as const),
  )
  return [
    band(at, [0, frame], out(ROUND, deep), TRIM),
    ...[-1, 1].map(foot),
    keystone,
  ]
    .map(painted)
    .concat(isFront ? bellPlate(middle, z + deep + 0.015) : [])
}

/** A brass bell on a round plate, over the front door. */
const bellPlate = (x: number, z: number) => {
  const y = 1.7
  return [
    painted(
      spindle(
        { x: 0, z: 0 },
        [
          [0.14, 0],
          [0.14, 0.025],
          [0, 0.026],
        ],
        ...([0x4a2019, 24] as const),
      )
        .rotateX(Math.PI / 2)
        .translate(x, y, z),
    ),
    polished(
      paint(
        new TorusGeometry(0.14, 0.02, 8, 28).translate(x, y, z + 0.025),
        BRASS,
      ),
    ),
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0.075, -0.06],
          [0.07, -0.04],
          [0.045, 0],
          [0.035, 0.045],
          [0, 0.07],
        ],
        ...([BRASS, 14] as const),
      )
        .scale(1, 1, 0.5)
        .translate(x, y, z + 0.03),
    ),
    polished(ball({ x, z: z + 0.045 }, y - 0.065, 0.018, BRASS)),
  ]
}

/**
 * The frame of a doorway in the wall on the right, as tall as that of any door
 * though the wall is low. One sees it from behind, and through it.
 */
export const doorwayFrame = ({ wall, middle }: DoorPlace) => {
  const deep = WALL_THICKNESS + 0.06
  // All the way round: its front, and its back
  const round: Corner[] = [
    [0, 0.05 * deep],
    [0, 0.88 * deep],
    [0.06, 0.96 * deep],
    [0.2, deep],
    [0.8, deep],
    [0.94, 0.96 * deep],
    [1, 0.88 * deep],
    [1, 0.05 * deep],
    [0.9, 0],
    [0.1, 0],
    [0, 0.05 * deep],
  ]
  return [
    painted(
      band({ x: 0, z: 0 }, [0, DOOR.frame], round, TRIM, { bottom: -0.1 })
        .rotateY(Math.PI / 2)
        .translate(wall - 0.03, 0, middle),
    ),
  ]
}

export type KnobSide = "left" | "right"
export type LeafKind = "plain" | "porthole" | "front"

/** A big round knob on its plate, at the edge of a leaf. */
const knobOf = (middle: number, z: number, knobOn: KnobSide) => {
  const x = middle + (knobOn === "right" ? 1 : -1) * (half - 0.15)
  return [
    spindle(
      { x: 0, z: 0 },
      [
        [0.07, 0],
        [0.065, 0.062],
        [0.035, 0.07],
        [0.03, 0.1],
      ],
      ...([BRASS, 14] as const),
    )
      .rotateX(Math.PI / 2)
      .translate(x, 0.7, z),
    ball({ x, z: z + 0.105 }, 0.7, 0.085, BRASS),
  ].map(polished)
}

/** Brass straps across the side of a leaf that it hangs by. */
const strapsOf = (middle: number, z: number, knobOn: KnobSide) =>
  [0.3, 1.02].map((up) =>
    polished(
      block(
        {
          ...{
            x: middle + (knobOn === "right" ? -half + 0.005 : half - 0.165),
          },
          ...{ z, width: 0.16, depth: 0.066 },
        },
        ...([up, 0.07, BRASS, 0] as const),
      ),
    ),
  )

/** How wide the rim of a leaf is around its planks or its glass. */
const RIM = 0.14

/** One of planks in a thick rim, with a porthole if it is that kind. */
const plankLeaf = (
  middle: number,
  z: number,
  knobOn: KnobSide,
  isPorthole: boolean,
) => {
  const at = { x: middle, z }
  const wide = half - RIM + 0.02
  const planks = 4
  const each = (2 * wide) / planks
  const plank = (i: number) => {
    const [from, to] = [
      -wide + i * each + 0.013,
      -wide + (i + 1) * each - 0.013,
    ]
    // Up to where the rim is over its ends
    const top = (aside: number) =>
      DOOR.spring +
      (DOOR.height - DOOR.spring - RIM / 2) *
        Math.sqrt(1 - (aside / (half - RIM / 4)) ** 2)
    const bends = [0, 1 / 3, 2 / 3, 1].map((share): Corner => {
      const aside = from + share * (to - from)
      return [middle + aside, top(aside)]
    })
    return cutout(
      [[middle + from, 0], [middle + to, 0], ...bends.toReversed()],
      ...([z, 0.034, WOOD.plank] as const),
    )
  }
  const y = 1.24
  return [
    arched(at, 0, [0, 0.02], WOOD.gap),
    ...Array.from({ length: planks }, (_, i) => plank(i)),
    band(at, [-RIM, 0], out(ROUND, 0.052), WOOD.rim),
    block(
      { x: middle - half + 0.05, z, width: DOOR.width - 0.1, depth: 0.046 },
      ...([0, 0.2, WOOD.kick, 0] as const),
    ),
  ]
    .map(wooden)
    .concat(
      isPorthole
        ? [
            cover(
              spindle(
                { x: 0, z: 0 },
                [
                  [0.17, 0],
                  [0.17, 0.045],
                  [0, 0.047],
                ],
                ...([PORT, 24] as const),
              )
                .rotateX(Math.PI / 2)
                .translate(middle, y, z),
              ...(["plain", 1.5] as const),
            ),
            polished(
              paint(
                new TorusGeometry(0.17, 0.034, 8, 28).translate(
                  ...([middle, y, z + 0.045] as const),
                ),
                BRASS,
              ),
            ),
          ]
        : [],
      strapsOf(middle, z, knobOn),
      knobOf(middle, z, knobOn),
    )
}

/**
 * The front door: a panel low down and glass over it, in six lights. The glass
 * that shines is `frontGlass`.
 */
const frontLeaf = (middle: number, z: number, knobOn: KnobSide) => {
  const at = { x: middle, z }
  const [pane, other] = frontPanes({ middle })
  const { bottom, top, out: behind } = pane
  const glass = { x: pane.from, z, width: other.to - pane.from }
  const tall = top - bottom
  const bar = (up: number) =>
    block({ ...glass, depth: 0.05 }, up, 0.035, FRONT.rim, 0)
  return [
    ...[
      arched(at, 0, [0, 0.03], FRONT.panel),
      block(
        { x: middle - half + 0.05, z, width: DOOR.width - 0.1, depth: 0.046 },
        ...([0, 0.2, FRONT.rim, 0] as const),
      ),
      block(
        { x: middle - half + 0.05, z, width: DOOR.width - 0.1, depth: 0.046 },
        ...([bottom - 0.1, 0.1, FRONT.rim, 0] as const),
      ),
      block(
        { x: middle - 0.05, z, width: 0.1, depth: 0.044 },
        ...([0.2, bottom - 0.3, FRONT.rim, 0] as const),
      ),
      ...[bottom + tall / 3, bottom + (2 * tall) / 3].map(bar),
      // Down the middle of the glass
      block(
        { x: middle - 0.0175, z, width: 0.035, depth: 0.052 },
        ...([bottom, tall, FRONT.rim, 0] as const),
      ),
      band(at, [-RIM, 0], out(ROUND, 0.058), FRONT.rim, {
        topInner: top - DOOR.height,
      }),
    ].map(wooden),
    cover(
      block(
        { ...glass, depth: behind },
        ...([bottom, tall, FRONT.glass, 0] as const),
      ),
      ...(["plain", 2] as const),
    ),
    ...strapsOf(middle, z, knobOn),
    ...knobOf(middle, z, knobOn),
  ]
}

/** A leaf that faces south, shut, with its hinge on the other side than its knob. */
export const leafShapes = (
  kind: LeafKind,
  middle: number,
  z: number,
  knobOn: KnobSide,
) =>
  kind === "front"
    ? frontLeaf(middle, z, knobOn)
    : plankLeaf(middle, z, knobOn, kind === "porthole")

/** The glass of the front door that shows the weather, just before its leaf. */
export const frontGlass = (middle: number, z: number) =>
  frontPanes({ middle }).map(({ from, to, bottom, top, out: behind }) =>
    new PlaneGeometry(to - from, top - bottom).translate(
      (from + to) / 2,
      (bottom + top) / 2,
      z + behind + 0.002,
    ),
  )

/**
 * Dark, where a leaf was: the room behind isn't drawn, and the wall behind the
 * door would look like a door painted on it.
 */
export const openingShape = (middle: number, z: number) =>
  cover(arched({ x: middle, z }, 0, [0, 0.01], DARK), "plain", 0)

/** All that a door with its frame takes up, along the longer side of this area. */
export const doorSolid = ({ x, z, width, depth }: Area) => {
  const isAlongX = width > depth
  const [long, deep] = isAlongX ? [width, depth] : [depth, width]
  const shape = arched({ x: 0, z: -deep / 2 }, long / 2 - half, [0, deep], 0)
  if (!isAlongX) shape.rotateY(Math.PI / 2)
  return shape.translate(x + width / 2, 0, z + depth / 2)
}
