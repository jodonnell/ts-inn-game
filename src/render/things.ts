import { randomFrom } from "@/src/sim/random"
import { TorusGeometry, type BufferGeometry } from "three"
import type { Rect } from "@/src/sim/world"
import { middleOf } from "./areas"
import type { Pattern } from "./patterns"
import { RUG_HEIGHT } from "./rugs"
import {
  ball,
  block,
  cover,
  flat,
  join,
  paint,
  polished,
  rod,
  spindle,
  surface,
  varnished,
  type Area,
  type Corner,
  type Corner3,
} from "./shapes"
import { cupSign, nameSign, PLUNGER, plungerSign, towelSign } from "./signs"
import type { ToolShapes } from "./tools"

/*
 * What players use and look after, in a shape for each state it can be in. Beds
 * are in `beds.ts`.
 */

const WATER = { edge: 0x6cc4ee, deep: 0x3f9bd8, light: 0xe4f6ff }
/** Boards under water are as much darker as this. */
const DAMP = 0x8d5f3a
const BRASS = 0xf6c445

/**
 * An uneven outline that just fits from -1 to 1 both ways. `wobble` is how far
 * it strays from round.
 */
const splash = (seed: number, wobble: number, count = 48): Corner[] => {
  const random = randomFrom(seed)
  const waves = [2, 3, 5, 7].map((times) => ({
    ...{ times, start: random() * 2 * Math.PI },
    size: (wobble * (0.6 + 0.8 * random())) / Math.sqrt(times),
  }))
  const corners = Array.from({ length: count }, (_, i): Corner => {
    const way = (i / count) * 2 * Math.PI
    const out = waves.reduce(
      (sum, { times, start, size }) =>
        sum + size * Math.sin(times * way + start),
      1,
    )
    return [out * Math.cos(way), out * Math.sin(way)]
  })
  const fit = (which: 0 | 1) => {
    const all = corners.map((corner) => corner[which])
    const [low, high] = [Math.min(...all), Math.max(...all)]
    return (value: number) => (2 * (value - low)) / (high - low) - 1
  }
  const [fitX, fitZ] = [fit(0), fit(1)]
  return corners.map(([x, z]) => [fitX(x), fitZ(z)])
}

/** An outline from -1 to 1 laid over an area, and drawn in by so much. */
const laidOver = (corners: readonly Corner[], area: Area, by = 1): Corner[] => {
  const { x, z } = middleOf(area)
  return corners.map(([right, down]) => [
    x + (right * by * area.width) / 2,
    z + (down * by * area.depth) / 2,
  ])
}

/** What an outline holds, with an edge that rises to this height. */
const pool = (
  corners: readonly Corner[],
  [bottom, top]: readonly [number, number],
  lip: number,
  color: number,
) => {
  const count = corners.length
  const x = corners.reduce((sum, corner) => sum + corner[0], 0) / count
  const z = corners.reduce((sum, corner) => sum + corner[1], 0) / count
  const inner = corners.map(([right, down]): Corner => {
    const out = Math.hypot(right - x, down - z)
    const share = Math.max(0.2, 1 - lip / out)
    return [x + (right - x) * share, z + (down - z) * share]
  })
  return [
    surface(
      ...([count, 1] as const),
      (u, v) => {
        const [right, down] = (v ? inner : corners)[
          (count - Math.round(u * count)) % count
        ]
        return [right, v ? top : bottom, down]
      },
      color,
    ),
    flat(inner, top, color),
  ]
}

/** A thin bright curve on water, around a spot. */
const ripple = (
  { x, z }: Readonly<{ x: number; z: number }>,
  [across, deep]: readonly [number, number],
  [from, to]: readonly [number, number],
) =>
  surface(
    ...([24, 1] as const),
    (u, v) => {
      const way = -(from + (to - from) * u) * 2 * Math.PI
      // Pointed at its ends
      const wide = v * 0.02 * (0.1 + 0.9 * Math.sin(Math.PI * u) ** 0.5)
      return [
        x + (across - wide) * Math.cos(way),
        0.023,
        z + (deep - wide * 0.8) * Math.sin(way),
      ]
    },
    WATER.light,
  )

/** Water spread over the floor under a leak, which shows through it. */
export const puddle = (area: Area, floor: Pattern) => {
  const middle = middleOf(area)
  const edge = splash(8, 0.13)
  const wet = (shape: BufferGeometry, gloss: number) =>
    cover(shape, floor, gloss)
  return join([
    wet(flat(laidOver(edge, area), 0.004, DAMP), 1),
    ...pool(laidOver(edge, area, 0.93), [0.004, 0.018], 0.05, WATER.edge).map(
      (shape) => wet(shape, 2),
    ),
    ...pool(laidOver(edge, area, 0.72), [0.0182, 0.0215], 0.1, WATER.deep).map(
      (shape) => wet(shape, 2),
    ),
    // Where the drop lands
    ...(
      [
        [0.13, 0.085, 0, 0.94],
        [0.27, 0.17, 0.32, 0.86],
        [0.42, 0.26, 0.05, 0.3],
      ] as const
    ).map(([across, deep, from, to]) =>
      cover(ripple(middle, [across, deep], [from, to]), "plain", 2),
    ),
  ])
}

/** A drop of water, around its middle. */
export const drop = () =>
  cover(
    spindle(
      { x: 0, z: 0 },
      [
        [0, -0.096],
        [0.05, -0.078],
        [0.074, -0.03],
        [0.066, 0.03],
        [0.034, 0.11],
        [0, 0.23],
      ],
      ...([0x9ad8fb, 14] as const),
    ),
    ...(["plain", 2] as const),
  )

/** The strings of a mop, as they lie on the floor. */
const mop = () => {
  const strings = 9
  return join([
    ...Array.from({ length: strings }, (_, i) => {
      const way = (i / strings) * 2 * Math.PI
      const [x, z] = [Math.cos(way), Math.sin(way)]
      return rod(
        [
          [0.02 * x, 0.1, 0.02 * z],
          [0.075 * x, 0.06, 0.075 * z],
          [0.125 * x, 0.03, 0.125 * z],
        ],
        ...([0.034, i % 3 ? 0xf6efdf : 0xdcd2bd, 4] as const),
      )
    }),
    spindle(
      { x: 0, z: 0 },
      [
        [0, 0.08],
        [0.05, 0.085],
        [0.045, 0.15],
        [0, 0.16],
      ],
      ...([0xc23a34, 10] as const),
    ),
  ])
}

/** The rubber cup of a plunger, with its mouth down. */
const plungerCup = () =>
  cover(
    spindle(
      { x: 0, z: 0 },
      [
        [0.095, 0.015],
        [0.12, 0],
        [0.125, 0.025],
        [0.105, 0.075],
        [0.055, 0.1],
        [0.04, 0.14],
        [0, 0.145],
      ],
      ...([PLUNGER.cup, 18] as const),
    ),
    ...(["plain", 0.5] as const),
  )

/** The soft head of a duster, the same from every side: tufts around a ball. */
const dusterHead = () =>
  join([
    ball({ x: 0, z: 0 }, 0, 0.085, 0xe58a3a),
    ...Array.from({ length: 26 }, (_, i) => {
      // Spread evenly over it
      const up = 1 - (2 * (i + 0.5)) / 26
      const way = i * Math.PI * (3 - Math.sqrt(5))
      const wide = Math.sqrt(1 - up * up)
      const [x, z] = [wide * Math.cos(way), wide * Math.sin(way)]
      const at = (far: number): Corner3 => [far * x, far * up, far * z]
      return rod(
        [at(0.06), at(0.15)],
        ...([0.045, i % 3 ? 0xf2a14e : 0xffc27a, 4] as const),
      )
    }),
  ])

/** The handle of a tool, from its foot to 1 above it. */
const toolHandle = (color: number) =>
  varnished(
    rod(
      [
        [0, 0.06, 0],
        [0, 1, 0],
      ],
      ...([0.02, color, 1] as const),
    ),
  )

/**
 * A hammer. Its head turns with its handle, so it is part of that, which is drawn shorter
 * along itself than here: hence so long a block. Its foot is the end of the wood.
 */
const HAMMER = { iron: 0x596066, wood: 0xd09a5a, handle: 0.37 }
const hammer = () => {
  const long = (far: number) => far / HAMMER.handle
  const iron = (z: number, depth: number, thick: number) =>
    polished(
      block(
        { x: -thick / 2, z, width: thick, depth },
        ...([long(-thick / 2), long(thick), HAMMER.iron, 0] as const),
      ),
    )
  return {
    foot: polished(ball({ x: 0, z: 0 }, 0, 0.026, HAMMER.wood)),
    handle: join([
      toolHandle(HAMMER.wood),
      iron(-0.045, 0.1, 0.058),
      // Its face, which strikes, and its claw
      ...[iron(-0.075, 0.03, 0.074), iron(0.055, 0.05, 0.034)],
    ]),
  }
}

/** A log for the fire. Its foot is the cut end ahead, and its handle all the rest. */
const LOG = { radius: 0.055, bark: 0x7a5233, cut: 0xe2b77c }
/** Something round that is as thick from 0 to so far up, and closed. */
const stub = (radius: number, from: number, to: number, color: number) =>
  spindle(
    { x: 0, z: 0 },
    [
      [0, from],
      [radius, from],
      [radius, to],
      [0, to],
    ],
    ...([color, 12] as const),
  )
const log = () => ({
  foot: stub(LOG.radius * 0.9, -0.004, 0.02, LOG.cut).rotateX(Math.PI / 2),
  handle: cover(
    join([
      stub(LOG.radius, 0.01, 0.99, LOG.bark),
      stub(LOG.radius * 0.9, 0.98, 1, LOG.cut),
    ]),
    ...(["wood", 0.3] as const),
  ),
})

/** An iron poker with a brass knob. Its foot is a hook, for the embers. */
const IRON = 0x2b2f35
const poker = () => ({
  foot: rod(
    [
      [0, 0, 0],
      [0, 0.03, 0.02],
      [0, 0.07, 0],
    ],
    ...([0.016, IRON] as const),
  ),
  handle: join([
    rod(
      [
        [0, 0, 0],
        [0, 0.95, 0],
      ],
      ...([0.018, IRON, 1] as const),
    ),
    polished(stub(0.03, 0.93, 1, BRASS)),
  ]),
})

/** What people work with, each in two parts, and a drop of water: see `tools.ts`. */
export const toolShapes = (): ToolShapes => ({
  parts: {
    mop: { foot: mop(), handle: toolHandle(0xd09a5a) },
    plunger: { foot: plungerCup(), handle: toolHandle(PLUNGER.handle) },
    duster: { foot: dusterHead(), handle: toolHandle(0xd09a5a) },
    hammer: hammer(),
    ...{ log: log(), poker: poker() },
  },
  drop: drop(),
})

/** The sole of a shoe that points east, from -1 to 1, and its heel. */
const SOLE: readonly Corner[] = [
  [-0.2, -0.42],
  [0.1, -0.66],
  [0.5, -0.8],
  [0.82, -0.62],
  [1, -0.1],
  [0.92, 0.42],
  [0.62, 0.72],
  [0.2, 0.62],
  [-0.2, 0.4],
]
const HEEL: readonly Corner[] = [
  [-0.36, -0.46],
  [-0.36, 0.44],
  [-0.68, 0.56],
  [-0.94, 0.36],
  [-1, 0],
  [-0.94, -0.36],
  [-0.68, -0.58],
]

const MUD = { print: 0x9a7440, smear: 0xcfa766, wet: 0xf6e4bc }

/**
 * Two muddy footprints in a patch of mud, around its middle, smeared and
 * still wet. They lie on top of any rug.
 */
export const mudPatch = ({ width, height }: Rect, unitsPerTile: number) => {
  const size = { width: width / unitsPerTile, depth: height / unitsPerTile }
  const area = { x: -size.width / 2, z: -size.depth / 2, ...size }
  const bottom = RUG_HEIGHT + 0.004
  const wet = (shape: BufferGeometry, gloss: number) =>
    cover(shape, "plain", gloss)
  const part = ([x, z, w, d]: readonly [
    number,
    number,
    number,
    number,
  ]): Area => ({
    ...{ x: area.x + x * size.width, z: area.z + z * size.depth },
    ...{ width: w * size.width, depth: d * size.depth },
  })
  const foot = (x: number, z: number, turn: number) =>
    [SOLE, HEEL].flatMap((outline) =>
      pool(
        outline.toReversed().map(([right, down]): Corner => {
          const [long, wide] = [right * 0.19, down * 0.105]
          return [
            x + long * Math.cos(turn) - wide * Math.sin(turn),
            z + long * Math.sin(turn) + wide * Math.cos(turn),
          ]
        }),
        ...([[bottom + 0.006, bottom + 0.018], 0.012, MUD.print] as const),
      ).map((shape) => wet(shape, 0.5)),
    )
  const drops: readonly Corner3[] = [
    [0.03, 0.8, 0.028],
    [0.95, 0.55, 0.024],
    [0.52, 0.06, 0.02],
    [0.45, 0.95, 0.016],
    [0.9, 0.93, 0.018],
  ]
  return join([
    // All of it is mud, pressed out from under the shoes.
    ...pool(
      laidOver(splash(12, 0.24), area),
      ...([[bottom, bottom + 0.006], 0.02, MUD.smear] as const),
    ).map((shape) => wet(shape, 0.1)),
    ...foot(-0.17, -0.088, 0.05),
    ...foot(0.17, 0.088, -0.04),
    ...drops.map(([x, z, radius]) => {
      const spot = part([x, z, 0, 0])
      const reach = Math.min(
        ...[radius, spot.x - area.x, area.x + area.width - spot.x],
        ...[spot.z - area.z, area.z + area.depth - spot.z],
      )
      return wet(
        flat(
          Array.from({ length: 8 }, (_, i): Corner => {
            const way = (i / 8) * 2 * Math.PI
            return [
              spot.x + reach * Math.cos(way),
              spot.z + reach * Math.sin(way),
            ]
          }),
          ...([bottom + 0.008, MUD.print] as const),
        ),
        1.5,
      )
    }),
    // Light on what is still wet
    ...(
      [
        [-0.1, -0.115, 0.06],
        [0.21, 0.05, 0.06],
        [-0.02, 0.1, 0.05],
      ] as const
    ).map(([x, z, long]) =>
      wet(
        flat(
          [
            [x - long, z + 0.002],
            [x, z - 0.008],
            [x + long, z],
            [x, z + 0.006],
          ],
          ...([bottom + 0.0195, MUD.wet] as const),
        ),
        2,
      ),
    ),
  ])
}

/** In the order of the world's guest rooms: for each key and behind its hook. */
export const KEY_COLORS = [
  ...[0xe8664d, 0x2fa8a0, 0x9a6fc4, 0x6f9e3f],
  // Pink, apart from the coral and the purple, and from the manager's blue
  0xf04fa0,
]

/** How each figure is written, from its bottom left to its top right corner. */
const FIGURES: Readonly<Record<string, readonly Corner[]>> = {
  1: [
    [0.22, 0.74],
    [0.55, 1],
    [0.55, 0.5],
    [0.55, 0],
  ],
  2: [
    [0.12, 0.72],
    [0.45, 1],
    [0.85, 0.74],
    [0.5, 0.36],
    [0.1, 0.02],
    [0.5, 0],
    [0.92, 0.02],
  ],
  3: [
    [0.12, 0.9],
    [0.6, 0.98],
    [0.75, 0.72],
    [0.4, 0.53],
    [0.82, 0.3],
    [0.6, 0.02],
    [0.1, 0.1],
  ],
  4: [
    [0.7, 0],
    [0.7, 1],
    [0.05, 0.3],
    [0.95, 0.3],
  ],
  5: [
    [0.85, 1],
    [0.22, 1],
    [0.15, 0.56],
    [0.55, 0.62],
    [0.82, 0.38],
    [0.7, 0.08],
    [0.4, 0],
    [0.1, 0.1],
  ],
}

/** The number of a room, this tall around a spot, on what faces south. */
const numberOf = (
  label: string,
  [x, y, z]: readonly [number, number, number],
  tall: number,
  color: number,
) => {
  const wide = 0.62 * tall
  return [...label].flatMap((figure, i) => {
    const strokes = FIGURES[figure]
    if (!strokes) return []
    const left = x + (i - label.length / 2) * wide
    return [
      rod(
        strokes.map(([right, up]) => [
          left + right * wide,
          y + (up - 0.5) * tall,
          z,
        ]),
        ...([0.1 * tall, color] as const),
      ),
    ]
  })
}

const enamel = (shape: BufferGeometry) => cover(shape, "plain", 0.7)

/** The number of a room on a round plate, its back at this spot. */
const numberPlate = (
  label: string,
  [x, y, z]: readonly [number, number, number],
  color: number,
) => [
  enamel(
    spindle(
      { x: 0, z: 0 },
      [
        [0.15, 0],
        [0.15, 0.03],
        [0.135, 0.045],
        [0, 0.047],
      ],
      ...([color, 24] as const),
    )
      .rotateX(Math.PI / 2)
      .translate(x, y, z),
  ),
  polished(
    paint(
      new TorusGeometry(0.15, 0.014, 6, 28).translate(x, y, z + 0.025),
      BRASS,
    ),
  ),
  ...numberOf(label, [x, y, z + 0.048], 0.17, 0xfffaf0),
]

/** A guest room as signs tell of it. */
type Signed = Readonly<{
  color: number
  label: string
  /** What the room is called, if that isn't only its number. */
  name?: string
}>

/**
 * What tells guest rooms apart from the hallway, at doors that face south: the
 * number over each, as over its key.
 */
export const doorSigns = (
  doors: readonly (Signed & Readonly<{ middle: number; wall: number }>)[],
) =>
  join(
    doors.flatMap(({ middle: x, wall, color, label }) =>
      // In front of the frame
      numberPlate(label, [x, 1.72, wall + 0.14], color),
    ),
  )

/**
 * The number of a guest room on the leaf of a door in a wall at the front, over
 * its lower panels, as over its key. The side that the camera sees is `wall`.
 */
export const frontDoorSign = ({
  middle,
  wall,
  color,
  label,
}: Signed & Readonly<{ middle: number; wall: number }>) =>
  join(numberPlate(label, [middle, 1.25, wall + 0.055], color))

/** The name of a guest room on its door, over the panels and clear of the knob. */
export const doorName = (
  {
    middle: x,
    wall,
    color,
  }: Readonly<{ middle: number; wall: number; color: number }>,
  name: string,
) =>
  join(
    nameSign(name, {
      ...{ x, top: 1.42, z: wall + 0.055 },
      ...{ width: 1.06, rim: color },
    }),
  )

/** How much smaller the cards that guests hang out are than a sign of a name. */
const CARD_SCALE = 0.7
/** Where one hangs, and how it is made there: see `doNotDisturbSign`. */
const cardOn = (
  { middle: x, wall }: Readonly<{ middle: number; wall: number }>,
  parts: BufferGeometry[],
) =>
  join(parts)
    .scale(CARD_SCALE, CARD_SCALE, CARD_SCALE)
    .translate(x - 0.1, 0.8, wall + 0.055)

/**
 * A card asking not to disturb, under the name on a door and clear of the knob,
 * a word to a line, with a red rim. It is a little to the side away from the
 * knob, which stands out towards whoever looks.
 */
export const doNotDisturbSign = (
  door: Readonly<{ middle: number; wall: number }>,
  words: string,
) =>
  cardOn(
    door,
    nameSign(words, { x: 0, top: 0, z: 0, width: 1.2, rim: 0xa8322a }),
  )

/** The card asking to make up the room of a guest who is out, with a yellow rim. */
export const makeUpRoomSign = (
  door: Readonly<{ middle: number; wall: number }>,
  words: string,
) =>
  cardOn(
    door,
    nameSign(words, { x: 0, top: 0, z: 0, width: 1.2, rim: 0xd9a02c }),
  )

/** The card that hangs there instead while they wait for a towel, with a blue rim. */
export const wantsTowelSign = (
  door: Readonly<{ middle: number; wall: number }>,
) => cardOn(door, towelSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** The same while their toilet is blocked. */
export const blockedToiletSign = (
  door: Readonly<{ middle: number; wall: number }>,
) =>
  cardOn(door, plungerSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** The same while they wait for a coffee. */
export const wantsCoffeeSign = (
  door: Readonly<{ middle: number; wall: number }>,
) => cardOn(door, cupSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** A big brass key with a coloured tag, hanging from its middle, facing south. */
export const keyShape = (color: number, label: string) => {
  const ring = (x: number, y: number, radius: number, thick: number) =>
    paint(new TorusGeometry(radius, thick, 8, 18).translate(x, y, 0), BRASS)
  const bar = (
    ...[x, y, width, height]: readonly [number, number, number, number]
  ) => block({ x, z: -0.028, width, depth: 0.056 }, y, height, BRASS, 0.012)
  const collar = (y: number) =>
    spindle(
      { x: 0, z: 0 },
      [
        [0.03, y - 0.022],
        [0.052, y],
        [0.03, y + 0.022],
      ],
      ...([BRASS, 10] as const),
    )
  return join([
    ...[
      ring(0, 0, 0.1, 0.034),
      ring(-0.078, -0.078, 0.034, 0.02),
      ring(0.078, -0.078, 0.034, 0.02),
      collar(-0.145),
      collar(-0.19),
      spindle(
        { x: 0, z: 0 },
        [
          [0, -0.435],
          [0.03, -0.43],
          [0.034, -0.11],
        ],
        ...([BRASS, 10] as const),
      ),
      bar(0.01, -0.42, 0.14, 0.055),
      bar(0.01, -0.335, 0.115, 0.05),
      bar(0.1, -0.42, 0.05, 0.1),
    ].map(polished),
    rod(
      [
        [-0.03, -0.09, 0.025],
        [-0.1, -0.06, 0.035],
        [-0.125, -0.1, 0.025],
      ],
      ...([0.011, 0x5b3522] as const),
    ),
    block(
      { x: -0.215, z: -0.02, width: 0.175, depth: 0.05 },
      -0.325,
      0.235,
      color,
      0.02,
    ),
    ...numberOf(label, [-0.1275, -0.215, 0.032], 0.13, 0xfdf6e3),
  ])
}

/** As wide as the sign of a room's name can be without being the next one's. */
const SIGN_WIDTH = 1.5

type Hook = Readonly<{ x: number; y: number; z: number }>
/** How far the board of the keys goes below their hooks. */
const BELOW_HOOKS = 0.62

/** A sign that hangs from the board of the keys, below one of their hooks. */
const hungSign = ({ x, y, z }: Hook, words: string, rim: number) => {
  const bottom = y - BELOW_HOOKS
  const top = bottom - 0.06
  // Clear of the rail along the wall
  const out = z + 0.07
  return [
    ...nameSign(words, { x, top, z: out, width: SIGN_WIDTH, rim }),
    ...[-0.4, 0.4].map((aside) =>
      polished(
        rod(
          [
            [x + aside, top - 0.02, out + 0.02],
            [x + aside, bottom, z + 0.06],
          ],
          ...([0.016, BRASS, 1] as const),
        ),
      ),
    ),
  ]
}

/** The one below the key of a room that is reserved, with a red rim. */
export const reservedSign = (hook: Hook, words: string) =>
  join(hungSign(hook, words, 0xa8322a))

/**
 * A board on a wall that faces south, with a hook for each key, on a plate
 * under the number of its room. If the room has a name, that hangs below the
 * board on a sign, where there is more space for it.
 */
export const keyRack = (hooks: readonly (Signed & Hook)[]) => {
  const left = Math.min(...hooks.map(({ x }) => x)) - 0.43
  const right = Math.max(...hooks.map(({ x }) => x)) + 0.43
  const [{ y, z }] = hooks
  const [bottom, top] = [y - BELOW_HOOKS, y + 0.45]
  const wide = right - left
  const wood = (...args: Parameters<typeof block>) => varnished(block(...args))
  return join([
    wood(
      { x: left, z: z - 0.1, width: wide, depth: 0.12 },
      bottom,
      top - bottom,
      0x5a2a1c,
      0,
    ),
    // Its frame
    wood(
      { x: left - 0.03, z: z - 0.1, width: wide + 0.06, depth: 0.19 },
      top - 0.01,
      0.05,
      0x94442b,
      0.02,
    ),
    wood(
      { x: left - 0.02, z: z - 0.1, width: wide + 0.04, depth: 0.17 },
      bottom - 0.03,
      0.055,
      0x94442b,
      0.02,
    ),
    ...[left, right - 0.05].map((x) =>
      varnished(
        block(
          { x, z: z - 0.1, width: 0.05, depth: 0.15 },
          bottom,
          top - bottom,
          0x8a3d27,
          0.012,
        ),
        true,
      ),
    ),
    ...hooks.flatMap(({ name, color, ...hook }) =>
      name ? hungSign(hook, name, color) : [],
    ),
    ...hooks.flatMap(({ x, color, label }) => [
      enamel(
        block(
          { x: x - 0.28, z: z - 0.05, width: 0.56, depth: 0.085 },
          y - 0.53,
          0.64,
          0xf8ecd2,
          0.015,
        ),
      ),
      ...numberPlate(label, [x, y + 0.28, z + 0.02], color),
      polished(
        rod(
          [
            [x, y + 0.085, z],
            [x, y + 0.07, z + 0.1],
            [x, y + 0.075, z + 0.15],
            [x, y + 0.12, z + 0.165],
          ],
          ...([0.02, BRASS, 8] as const),
        ),
      ),
    ]),
  ])
}
