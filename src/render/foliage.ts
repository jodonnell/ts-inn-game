import { randomFrom } from "@/src/shared/sim/random"
import { Color, Matrix4, type BufferGeometry } from "three"
import {
  bothSides,
  cover,
  join,
  rod,
  spindle,
  surface,
} from "@/src/shared/render/shapes"

/*
 * Plants in pots, and flowers in vases. Each stands on its spot, about `size`
 * tall, and no two spots have quite the same.
 */

type Spot = Readonly<{ x: number; z: number }>

const GREENS = {
  dark: [0x35652c, 0x3d7030, 0x2f5c2b],
  middle: [0x4f8a38, 0x58943b, 0x467f35],
  light: [0x74ab46, 0x80b54c, 0x689f41],
}
const EARTH = 0x3d2a20

const seedAt = ({ x, z }: Spot) => Math.round(x * 731 + z * 1117)

const pick = <T>(list: readonly T[], share: number) =>
  list[Math.floor(share * list.length)]

/** A leaf that grows from here: up by `pitch`, and then over by its weight. */
const leaf = (
  { x, z }: Spot,
  y: number,
  {
    yaw,
    pitch,
    length,
    width,
  }: Readonly<{ yaw: number; pitch: number; length: number; width: number }>,
  color: number,
) =>
  bothSides(
    surface(
      2,
      4,
      (u, v) => {
        const half = (width / 2) * Math.sin(Math.PI * v ** 0.7)
        const across = 1 - 2 * u
        // Folded a little along its middle
        const fold = Math.abs(across) * half * 0.5
        return [across * half, fold - 0.45 * length * v * v, v * length]
      },
      color,
    ),
  ).applyMatrix4(
    new Matrix4()
      .makeTranslation(x, y, z)
      .multiply(new Matrix4().makeRotationY(yaw))
      .multiply(new Matrix4().makeRotationX(-pitch)),
  )

type Arch = Readonly<{
  yaw: number
  /** How steeply it sets out, and how far it has turned down by its tip. */
  pitch: number
  bend: number
  length: number
  width: number
}>

/** The part of a broad leaf that is stalk */
const STALK = 0.22

/**
 * A broad leaf on a stalk, which rises from here and arches over. One half of
 * it catches the light, so that its rib shows.
 */
const broadLeaf = (
  { x, z }: Spot,
  y: number,
  { yaw, pitch, bend, length, width }: Arch,
  color: number,
) => {
  const rows = 8
  const spine = [{ out: 0, up: 0, slope: pitch }]
  for (let row = 1; row <= rows; row += 1) {
    const before = spine[row - 1]
    const slope = pitch - bend * ((row - 0.5) / rows) ** 1.3
    spine.push({
      out: before.out + (Math.cos(slope) * length) / rows,
      up: before.up + (Math.sin(slope) * length) / rows,
      slope,
    })
  }
  const lit = new Color(color).lerp(new Color(0xd6e88a), 0.22).getHex()
  return bothSides(
    surface(
      2,
      rows,
      (u, v) => {
        const { out, up, slope } = spine[Math.round(v * rows)]
        const along = Math.max(0, (v - STALK) / (1 - STALK))
        // Widest near its foot, and then to a point
        const blade = Math.sin(Math.PI * along ** 0.65)
        const half = Math.max(v < 1 ? 0.03 : 0, blade) * (width / 2)
        const across = 1 - 2 * u
        const fold = 0.35 * Math.abs(across) * half
        return [
          across * half,
          up + fold * Math.cos(slope),
          out - fold * Math.sin(slope),
        ]
      },
      (u) => (u < 0.5 ? lit : color),
    ),
  ).applyMatrix4(
    new Matrix4()
      .makeTranslation(x, y, z)
      .multiply(new Matrix4().makeRotationY(yaw)),
  )
}

/** Broad leaves in rings, the upper ones lighter and steeper. */
const LEAF_RINGS = [
  {
    ...{ count: 6, pitch: 0.95, bend: 1.75, length: 0.56, width: 0.34 },
    greens: GREENS.dark,
  },
  {
    ...{ count: 5, pitch: 1.2, bend: 1.5, length: 0.64, width: 0.32 },
    greens: GREENS.middle,
  },
  {
    ...{ count: 3, pitch: 1.45, bend: 1.05, length: 0.62, width: 0.27 },
    greens: GREENS.light,
  },
]

export const pottedPlant = (
  spot: Spot,
  bottom: number,
  size: number,
  pot = 0xd8c3a5,
  seed = seedAt(spot),
): BufferGeometry[] => {
  const random = randomFrom(seed + 1)
  const at = (share: number) => bottom + share * size
  const rim = 0.46
  const turned: readonly (readonly [number, number])[] = [
    [0, 0],
    [0.17, 0],
    [0.19, 0.04],
    [0.165, 0.07],
    [0.225, 0.38],
    [0.255, 0.39],
    [0.255, rim],
    [0.215, rim],
    [0.21, rim - 0.04],
  ]
  return [
    cover(
      spindle(
        spot,
        turned.map(([radius, height]) => [radius * size, at(height)]),
        pot,
        18,
      ),
      "plain",
      0.8,
    ),
    spindle(
      spot,
      [
        [0.215 * size, at(rim - 0.04)],
        [0, at(rim - 0.02)],
      ],
      EARTH,
    ),
    ...LEAF_RINGS.flatMap(
      ({ count, pitch, bend, length, width, greens }, ring) =>
        Array.from({ length: count }, (_, i) => {
          const turn = (i + ring * 0.5 + 0.4 * random()) / count
          return cover(
            broadLeaf(
              spot,
              at(rim - 0.03),
              {
                yaw: turn * 2 * Math.PI,
                pitch: pitch + 0.1 * random(),
                bend,
                length: length * size * (0.9 + 0.15 * random()),
                width: width * size,
              },
              pick(greens, random()),
            ),
            "plain",
            0.35,
          )
        }),
    ),
  ]
}

const PETALS = [0xf6b7b0, 0xe8776f, 0xfbeadb, 0xf2c14e, 0xd85c6a]
const HEART = { yellow: 0xe9b13c, brown: 0x7a4a2a }

/**
 * How petals open, from the foot of the flower to their tips: how far out and
 * how high. Tulips stay closed, and daisies lie open.
 */
const KINDS = [
  {
    petals: 6,
    line: [
      [0.2, 0],
      [0.9, 0.5],
      [0.72, 1.5],
    ],
  },
  {
    petals: 7,
    line: [
      [0.15, 0.35],
      [0.8, 0.62],
      [1.25, 0.5],
    ],
  },
  {
    petals: 5,
    line: [
      [0.15, 0],
      [0.75, 0.6],
      [1.15, 0.95],
    ],
  },
] as const

/** An open flower that faces along its stalk, from its foot. */
const blossom = (radius: number, color: number, kind: number) => {
  const { petals, line } = KINDS[kind % KINDS.length]
  const inner = new Color(color).multiplyScalar(0.72).getHex()
  const heart = color === PETALS[3] ? HEART.brown : HEART.yellow
  return join([
    bothSides(
      surface(
        2 * petals,
        2,
        (u, v) => {
          const [out, up] = line[Math.round(v * 2)]
          const step = Math.round(u * 2 * petals)
          // Between two petals it is cut in, more so at their tips.
          const cut = step % 2 === 0 ? 1 - 0.42 * v : 1
          const turn = u * 2 * Math.PI
          return [
            radius * out * cut * Math.sin(turn),
            radius * up * (step % 2 === 0 ? 1 - 0.12 * v : 1),
            radius * out * cut * Math.cos(turn),
          ]
        },
        (_, v) => (v < 0.5 ? inner : color),
      ),
    ),
    spindle(
      { x: 0, z: 0 },
      [
        [0.34 * radius, 0.42 * radius],
        [0.26 * radius, 0.72 * radius],
        [0, 0.8 * radius],
      ],
      heart,
      6,
    ),
  ])
}

export const flowers = (
  spot: Spot,
  bottom: number,
  size: number,
  vase = 0xd8c3a5,
  seed = seedAt(spot),
): BufferGeometry[] => {
  const random = randomFrom(seed + 1)
  const at = (share: number) => bottom + share * size
  const neck = 0.45
  const turned: readonly (readonly [number, number])[] = [
    [0, 0],
    [0.11, 0],
    [0.12, 0.03],
    [0.185, 0.15],
    [0.185, 0.23],
    [0.09, 0.37],
    [0.085, 0.41],
    [0.12, neck],
    [0.09, neck - 0.01],
  ]
  const stalks = Array.from({ length: 9 }, (_, i) => {
    // One up in the middle, and two rings around it
    const ring = i === 0 ? 0 : i < 4 ? 1 : 2
    const yaw = i * 2.1 + 0.5 * random()
    const lean = [0.02, 0.35, 0.75][ring] + 0.1 * random()
    const length = ([0.52, 0.46, 0.36][ring] + 0.05 * random()) * size
    const matrix = new Matrix4()
      .makeTranslation(spot.x, at(neck - 0.06), spot.z)
      .multiply(new Matrix4().makeRotationY(yaw))
      .multiply(new Matrix4().makeRotationX(lean))
    const color = pick(PETALS, random())
    return [
      rod(
        [
          [0, 0, 0],
          [0, length, 0],
        ],
        0.008 * size,
        GREENS.dark[1],
        1,
      ),
      blossom((0.085 + 0.02 * random()) * size, color, i + seed).translate(
        0,
        length - 0.02 * size,
        0,
      ),
    ].map((shape) => shape.applyMatrix4(matrix))
  })
  return [
    cover(
      spindle(
        spot,
        turned.map(([radius, height]) => [radius * size, at(height)]),
        vase,
        18,
      ),
      "plain",
      1,
    ),
    ...stalks.flat(),
    ...Array.from({ length: 10 }, (_, i) =>
      leaf(
        spot,
        at(neck - 0.04),
        {
          yaw: i * 2.4 + random(),
          pitch: 0.35 + 0.8 * random(),
          length: (0.3 + 0.08 * random()) * size,
          width: 0.11 * size,
        },
        pick([...GREENS.dark, ...GREENS.middle, ...GREENS.light], random()),
      ),
    ),
  ]
}
