import type { BufferGeometry } from "three"
import { lump, withCoat } from "./bodies"
import { longCoat, scratchyBrow, softBrow } from "./clothes"
import { brows, type Head, type HeadLook } from "./heads"
import type { Lodger } from "./lodgers"
import { spindle } from "./shapes"

/*
 * People from the town, in the order of `bar.town.looks` in the config. They come in for a
 * drink, and keep their things on: each has a long coat, a scarf and something on their head,
 * so that one sees from afar that they want no room.
 */

type Hat = (head: Head) => BufferGeometry[]

/** A flat cap, with its peak in front. */
const flatCap =
  (cloth: number, peak: number): Hat =>
  (head) => [
    lump(
      head.on([0, 1, 0.05], 0.022),
      ...([[0.285, 0.068, 0.27], cloth] as const),
      { sides: 14, rings: 7 },
    ),
    lump(
      head.on([0, 0.84, 0.78], 0.03),
      ...([[0.2, 0.02, 0.12], peak] as const),
      { sides: 12, rings: 5 },
    ),
  ]

/** A round hat with a brim. */
const bowler =
  (felt: number, band: number): Hat =>
  (head) => {
    const [x, y, z] = head.on([0, 1, -0.05])
    return [
      spindle(
        { x, z },
        [
          [0.17, y - 0.05],
          [0.27, y - 0.034],
          [0.275, y - 0.02],
          [0.186, y - 0.026],
          [0.18, y + 0.036],
          [0.14, y + 0.076],
          [0, y + 0.092],
        ],
        ...([felt, 18] as const),
      ),
      spindle(
        { x, z },
        [
          [0.19, y - 0.026],
          [0.19, y + 0.006],
        ],
        ...([band, 18] as const),
      ),
    ]
  }

/** A knitted hat with a bobble. */
const bobbleHat =
  (wool: number, bobble: number): Hat =>
  (head) => {
    const [x, y, z] = head.on([0, 1, -0.08])
    return [
      spindle(
        { x, z },
        [
          [0.225, y - 0.065],
          [0.25, y - 0.05],
          [0.244, y - 0.004],
          [0.215, y + 0.004],
          [0.17, y + 0.044],
          [0.09, y + 0.07],
          [0, y + 0.076],
        ],
        ...([wool, 20] as const),
      ),
      lump([x, y + 0.07, z], [0.046, 0.036, 0.046], bobble, {
        ...{ sides: 9, rings: 7 },
      }),
    ]
  }

/** A headscarf, knotted under the chin. */
const headscarf =
  (cloth: number, knot: number): Hat =>
  (head) => [
    ...(
      [
        [-0.86, 0.1, -0.1, 0.09],
        [-0.76, 0.6, 0, 0.11],
        [-0.3, 0.98, 0, 0.14],
        [0.3, 0.98, 0, 0.14],
        [0.76, 0.6, 0, 0.11],
        [0.86, 0.1, -0.1, 0.09],
        [0, 0.5, -0.95, 0.17],
      ] as const
    ).map(([x, up, z, size]) =>
      lump(
        head.on([x, up, z], 0.004),
        ...([[size, 0.85 * size, size], cloth] as const),
        { sides: 9, rings: 5 },
      ),
    ),
    ...[-1, 1].map((side) =>
      lump(
        head.on([0.16 * side, -0.98, 0.5], 0.01),
        ...([[0.06, 0.03, 0.03], knot] as const),
        { tilt: 0.4 * side, sides: 8, rings: 5 },
      ),
    ),
  ]

/** Hair at the sides and at the back, under a hat. */
const fringe = (color: number) => (head: Head) =>
  (
    [
      [-0.9, 0.2, 0, 0.055],
      [0.9, 0.2, 0, 0.055],
      [-0.7, 0, -0.75, 0.1],
      [0.7, 0, -0.75, 0.1],
      [0, 0.1, -1, 0.11],
    ] as const
  ).map(([x, up, z, size]) =>
    lump(
      head.on([x, up, z], 0.004),
      ...([[size, 0.9 * size, size], color] as const),
      { sides: 9, rings: 6 },
    ),
  )

/** A scarf round their neck, with one end hanging down in front. */
const scarf = (wool: number) =>
  withCoat([
    lump([0, 0.765, 0.012], [0.112, 0.045, 0.1], wool, { sides: 12, rings: 5 }),
    lump([0.052, 0.64, 0.125], [0.036, 0.115, 0.02], wool, {
      ...{ back: -0.12, sides: 8, rings: 7 },
    }),
  ])

type Look = Readonly<{
  /** Its skin, how large it is, and how much wider below, */
  head: readonly [skin: number, size: HeadLook["size"], pear: number]
  hair: number
  hat: Hat
  coat: readonly [cloth: number, trousers: number, feet: number]
  scarf: number
  night: number
  isGruff?: true
}>

const from = ({ head, hair, hat, coat, night, ...look }: Look): Lodger => {
  const [skin, size, pear] = head
  return {
    head: {
      ...{ skin, size, pear },
      lumps: [
        [1, -0.5, 0.3, 0.05, 0.07],
        [-1, -0.5, 0.3, 0.05, 0.07],
      ],
      ...{ eye: 0.154, pupil: 0.2 },
      mouth: { wide: 0.136, open: 0.126, hang: look.isGruff ? 0.045 : 0.02 },
      teeth: [[look.isGruff ? 0.03 : 0, 0.08, 0.055, 0]],
    },
    top: (on) => [
      ...brows(on, look.isGruff ? scratchyBrow : softBrow(0.206, 0.01), 0.013),
      ...fringe(hair)(on),
      ...hat(on),
    ],
    night,
    day: (cover) => [...longCoat(...coat)(cover), ...scarf(look.scarf)],
  }
}

const LOOKS: readonly Look[] = [
  {
    ...{ head: [0xe2a184, [0.36, 0.325, 0.33], 0.08], hair: 0x5a3a26 },
    ...{
      hat: flatCap(0x6b5a42, 0x54452f),
      coat: [0x4a5a6b, 0x33333b, 0x2b211c],
    },
    ...{ scarf: 0xd9a03a, night: 0xaebfd0, isGruff: true },
  },
  {
    ...{ head: [0x8a5a3c, [0.345, 0.34, 0.32], -0.02], hair: 0x1d1715 },
    ...{
      hat: bobbleHat(0xc2513f, 0xf0e4cf),
      coat: [0x2f5d50, 0x2c2f38, 0x3a2a20],
    },
    ...{ scarf: 0xf0e4cf, night: 0xd0b8a0 },
  },
  {
    ...{ head: [0xf0c9ae, [0.35, 0.335, 0.325], 0.04], hair: 0xb9742f },
    ...{
      hat: bobbleHat(0x3f6fa3, 0xe8c33c),
      coat: [0x8c4a3a, 0x3c3a44, 0x2d2420],
    },
    ...{ scarf: 0x3f6fa3, night: 0xbfd0ae },
  },
  {
    ...{ head: [0xb87d58, [0.365, 0.32, 0.34], 0.12], hair: 0x2a2220 },
    ...{
      hat: bowler(0x35302e, 0x7a2f2f),
      coat: [0x6a5a78, 0x2d2b33, 0x1d1a1c],
    },
    ...{ scarf: 0x9fb7a0, night: 0xc9c0dc, isGruff: true },
  },
  {
    ...{ head: [0xedb99b, [0.345, 0.33, 0.325], 0.06], hair: 0x8f8c88 },
    ...{
      hat: headscarf(0x5c8f8a, 0x4a7672),
      coat: [0xb07a3c, 0x4a4038, 0x33261f],
    },
    ...{ scarf: 0x7a3f5c, night: 0xe0c8c8 },
  },
  {
    // Walt: gray, and as dark as what he says
    ...{ head: [0xd6b7a2, [0.35, 0.34, 0.32], 0.02], hair: 0xd9d6d0 },
    ...{
      hat: bowler(0x4a4640, 0x2a2724),
      coat: [0x55504a, 0x3a3733, 0x1f1b19],
    },
    ...{ scarf: 0x7b2f33, night: 0xb9b4a8, isGruff: true },
  },
  {
    // Dolores: all in violet and gold
    ...{ head: [0xc9977a, [0.34, 0.335, 0.32], 0.03], hair: 0x3a1f2c },
    ...{
      hat: headscarf(0xd9a83a, 0xb88a28),
      coat: [0x6d2f6b, 0x3a2438, 0x8c2f45],
    },
    ...{ scarf: 0xd9a83a, night: 0xe3b6cf },
  },
  {
    // Merle: straight from the lake, in oilskins
    ...{ head: [0xcf8f72, [0.365, 0.325, 0.335], 0.1], hair: 0xc9a36a },
    ...{
      hat: bobbleHat(0x2f4a5c, 0x2f4a5c),
      coat: [0xd8b02c, 0x3f5a3c, 0x2f4a30],
    },
    ...{ scarf: 0x2f4a5c, night: 0xa8c4c0, isGruff: true },
  },
]

export const TOWN_LODGERS: readonly Lodger[] = LOOKS.map(from)
