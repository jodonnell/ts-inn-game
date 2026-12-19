import { Matrix4, type BufferGeometry } from "three"
import { randomFrom } from "./layout"
import { bothSides, cover, rod, spindle, surface } from "./shapes"

/*
 * Plants in pots, and flowers in vases. Each stands on its spot, about `size`
 * tall, and no two spots have quite the same.
 */

type Spot = Readonly<{ x: number; z: number }>

const GREENS = {
  dark: [0x23603a, 0x2c6b3d, 0x1f5a3c],
  middle: [0x3c8446, 0x458c48, 0x35793f],
  light: [0x62a552, 0x6fae58, 0x589b4e],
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

/** Broad leaves in rings, the upper ones lighter and steeper. */
const LEAF_RINGS = [
  { count: 7, pitch: 0.3, length: 0.42, greens: GREENS.dark },
  { count: 7, pitch: 0.75, length: 0.48, greens: GREENS.middle },
  { count: 5, pitch: 1.15, length: 0.56, greens: GREENS.light },
]

export const pottedPlant = (
  spot: Spot,
  bottom: number,
  size: number,
  pot = 0xf3e6cf,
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
    ...LEAF_RINGS.flatMap(({ count, pitch, length, greens }, ring) =>
      Array.from({ length: count }, (_, i) => {
        const turn = (i + ring * 0.5 + 0.4 * random()) / count
        return cover(
          leaf(
            spot,
            at(rim - 0.03),
            {
              yaw: turn * 2 * Math.PI,
              pitch: pitch + 0.15 * random(),
              length: length * size * (0.85 + 0.25 * random()),
              width: 0.2 * size,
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

/** An open flower that faces along its stalk, from its foot. */
const blossom = (radius: number, color: number) =>
  spindle(
    { x: 0, z: 0 },
    (
      [
        [0.15, 0],
        [0.95, 0.5],
        [1, 1.05],
        [0.7, 0.8],
        [0.55, 1.15],
        [0, 1.35],
      ] as const
    ).map(([out, up]) => [out * radius, up * radius]),
    color,
    8,
  )

export const flowers = (
  spot: Spot,
  bottom: number,
  size: number,
  vase = 0x4f86a8,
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
      blossom((0.085 + 0.02 * random()) * size, color).translate(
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
