import { CatmullRomCurve3, Color, Vector3, type BufferGeometry } from "three"
import {
  ARM,
  HAND,
  LEG,
  limbs,
  lump,
  withBody,
  withCoat,
} from "@/src/shared/render/bodies"
import { moveWith } from "@/src/shared/render/figures"
import {
  block,
  join,
  mixed,
  surface,
  type Corner3,
} from "@/src/shared/render/shapes"
import { BODY, SIDES, signOf } from "@/src/shared/render/stance"

/*
 * Small, tired people of felt and wool: a big soft head with dots for eyes and
 * heavy brows, a coat that is too large, and boots. They have the joints of
 * everybody else, so they stand, sit and walk as all do.
 */

const TURN = 2 * Math.PI
const COLORS = {
  ...{ skin: 0xdc9f74, old: 0xd49a78, pale: 0xd9a486, ink: 0x15100f },
  ...{ brown: 0x6e4632, dark: 0x4d3a40, grey: 0xaaa098, rust: 0x99522f },
  ...{ coat: 0x94704a, moss: 0x7d7549, umber: 0x7e6245, slate: 0x687a86 },
  ...{ wine: 0x963f4d, mustard: 0xc08f36, teal: 0x44807f, wool: 0x7d797c },
  ...{ shirt: 0x5a4f51, trousers: 0x675a55, boots: 0x7d4d34, sole: 0x4a3024 },
  ...{ leather: 0xb0813f, brass: 0xc79a4a },
} as const

/** Between -1 and 1, soft, and the same at the same place. */
const noiseAt = (x: number, y: number, z: number) =>
  (Math.sin(x * 41 + y * 23 + 1.3) * Math.sin(y * 37 - z * 29 + 0.4) +
    Math.sin(z * 53 + x * 31) * Math.sin(y * 61 + x * 17 + 2.1) * 0.7) /
  1.7
const speckAt = (x: number, y: number, z: number) => {
  const all = Math.sin(x * 1271.3 + y * 3117.7 + z * 747.1) * 43758.5
  return 2 * (all - Math.floor(all)) - 1
}

/** Wool is never of one colour: it is patchy, with flecks. */
const felted = (shape: BufferGeometry, rough = 1) => {
  const places = shape.getAttribute("position")
  const colors = shape.getAttribute("color")
  const ways = shape.getAttribute("normal")
  for (let i = 0; i < places.count; i += 1) {
    const [x, y, z] = [places.getX(i), places.getY(i), places.getZ(i)]
    // Where a shape comes to a point it faces nowhere, and all light there would go out.
    const far = Math.hypot(ways.getX(i), ways.getY(i), ways.getZ(i))
    if (!(far > 0.01)) ways.setXYZ(i, 0, 1, 0)
    const by = 1 + rough * (0.14 * noiseAt(x, y, z) + 0.19 * speckAt(x, y, z))
    colors.setXYZ(
      ...([i, colors.getX(i) * by, colors.getY(i) * by] as const),
      colors.getZ(i) * by,
    )
  }
  return shape
}

/** What something flat lies on: it is flat towards the middle of that. */
type Around = "head" | "body"

/** A roll of wool through these points, so thick at each share of its length. */
const roll = (
  through: readonly Corner3[],
  thick: (share: number) => number,
  color: number,
  {
    steps = 5 * (through.length - 1),
    sides = 7,
    flat = 1,
    closed = false,
    around = null as Around | null,
  } = {},
) => {
  const curve = new CatmullRomCurve3(
    through.map((point) => new Vector3(...point)),
    closed,
  )
  const { normals, binormals } = curve.computeFrenetFrames(steps, closed)
  const spots = Array.from({ length: steps + 1 }, (_, i) =>
    curve.getPointAt(i / steps),
  )
  if (around) {
    spots.forEach((at, i) => {
      const along = curve.getTangentAt(i / steps)
      const out = at.clone().setY(around === "head" ? at.y - SKULL.y : 0)
      normals[i] = out.addScaledVector(along, -out.dot(along)).normalize()
      binormals[i] = along.clone().cross(normals[i]).normalize()
    })
  }
  const shape = surface(
    ...([sides, steps] as const),
    (u, v) => {
      const i = Math.round(v * steps)
      const far = Math.max(0.0015, thick(v))
      const [cos, sin] = [Math.cos(u * TURN), Math.sin(u * TURN)]
      const at = spots[i]
        .clone()
        .addScaledVector(normals[i], cos * far * flat)
        .addScaledVector(binormals[i], sin * far)
      return [at.x, at.y, at.z]
    },
    color,
  )
  return felted(shape)
}
/** Thick in its middle, and round at both ends. */
const sausage =
  (thick: number, ends = 0.35) =>
  (share: number) =>
    thick * Math.min(1, Math.sin(Math.PI * share) / ends) ** 0.5
/** From a root to a point. */
const lockOf = (thick: number) => (share: number) =>
  thick * Math.min(1, 0.55 + 3 * share) * Math.max(0, 1 - share ** 3)

/* Heads */

const SKULL = { y: 1.085, wide: 0.262, tall: 0.272, deep: 0.286 } as const
/** A place on the head, so far round to their left from the front, and up from its middle (radians). */
const onHead = (round: number, up: number, out = 0): Corner3 => [
  Math.sin(round) * Math.cos(up) * (SKULL.wide + out),
  SKULL.y + Math.sin(up) * (SKULL.tall + out),
  Math.cos(round) * Math.cos(up) * (SKULL.deep + out),
]
/** How much fuller the head is there at its front. */
const cheeksAt = (up: number) => 0.016 * Math.exp(-(((up + 0.42) / 0.3) ** 2))
/** A place on the face, by how far aside and how high it is. */
const onFace = (x: number, y: number, out = 0): Corner3 => {
  const [a, b] = [x / SKULL.wide, (y - SKULL.y) / SKULL.tall]
  const full = cheeksAt(Math.asin(Math.max(-1, Math.min(1, b))))
  return [
    x,
    y,
    SKULL.deep * Math.sqrt(Math.max(0, 1 - a * a - b * b)) + full + out,
  ]
}

/** From the edge that is given for each way up to the crown. */
const capOf = (
  edge: (round: number) => number,
  out: (round: number, share: number) => number,
  color: number,
  [columns, rows]: readonly [number, number] = [36, 9],
) =>
  felted(
    surface(
      columns,
      rows,
      (u, v) => {
        const round = (u - 0.5) * TURN
        const from = edge(round)
        return onHead(round, from + (Math.PI / 2 - from) * v, out(round, v))
      },
      color,
    ),
  )

/** What one looks like: whatever is on the head, and what is worn. */
type Look = Readonly<{
  skin: number
  brow: number
  /** How old they are, from 0 to 1, by the lines in their face. */
  age?: number
  top: () => BufferGeometry[]
  coat: number
  /** How stout they are. */
  stout?: number
  neck: () => BufferGeometry[]
  /** Whatever else goes along with the chest. */
  more?: () => BufferGeometry[]
  gloves: number
}>

const faceOf = ({ skin, brow, age = 0.3 }: Look) => {
  const line = mixed(skin, 0x6a2a20, 0.42)
  const crease = (
    spots: readonly (readonly [number, number])[],
    thick = 0.0045,
  ) =>
    roll(
      spots.map(([x, y]) => onFace(x, y, 0.001)),
      ...([sausage(thick), line, { sides: 5 }] as const),
    )
  const head = felted(
    surface(
      ...([34, 20] as const),
      (u, v) => {
        const [round, up] = [(u - 0.5) * TURN, (v - 0.5) * Math.PI]
        // Fuller at the cheeks
        const ahead = Math.max(0, Math.cos(round))
        const cheeks = ahead * cheeksAt(up)
        return onHead(round, up, cheeks + 0.0025 * noiseAt(round, up, 0))
      },
      skin,
    ),
    0.45,
  )
  const eyes = SIDES.flatMap((side) => {
    const sign = signOf(side)
    const at = onFace(sign * 0.1, 1.09, 0)
    const [x, y, z] = at
    return [
      moveWith(
        lump(at, [0.026, 0.03, 0.014], COLORS.ink, { sides: 12, rings: 8 }),
        `${side}Eye`,
      ),
      moveWith(
        lump(
          [x + 0.007, y + 0.01, z + 0.0125],
          [0.0055, 0.0055, 0.004],
          0xe8dcd0,
        ),
        `${side}Eye`,
      ),
      // Sad ones: they rise towards the nose. Half of them goes along with their joint, which is far above.
      moveWith(
        roll(
          [
            onFace(sign * 0.036, 1.206, 0.014),
            onFace(sign * 0.076, 1.2, 0.02),
            onFace(sign * 0.114, 1.178, 0.02),
            onFace(sign * 0.146, 1.146, 0.014),
          ],
          (share) =>
            0.025 * Math.min(1, 6 * share + 0.4) * (1 - 0.45 * share ** 2),
          ...([brow, { flat: 0.75, around: "head" }] as const),
        ),
        () => [
          ["head", 0.5],
          [`${side}Brow`, 0.5],
        ],
      ),
      felted(
        lump(onHead(sign * 1.5, -0.12, 0.012), [0.034, 0.058, 0.044], skin, {
          ...{ sides: 12, rings: 9 },
        }),
        0.4,
      ),
      lump(onHead(sign * 1.42, -0.12, 0.04), [0.012, 0.032, 0.022], line),
      // Tired under the eyes
      crease([
        [sign * 0.07, 1.052],
        [sign * 0.098, 1.043],
        [sign * 0.126, 1.054],
      ]),
    ]
  })
  const mouth = moveWith(
    crease(
      [
        [-0.05, 0.968],
        [-0.024, 0.988],
        [0.024, 0.988],
        [0.05, 0.968],
      ],
      0.0085,
    ),
    (x) => {
      const end = Math.min(1, Math.abs(x) / 0.05) ** 2
      return [
        ["head", 1 - end],
        ["corners", end],
      ]
    },
  )
  const nose = lump(
    onFace(0, 1.048, 0.008),
    [0.032, 0.029, 0.034],
    mixed(skin, 0xb8482e, 0.16),
    {
      ...{ sides: 14, rings: 10 },
    },
  )
  const lines = [
    // Between the brows
    crease([
      [-0.012, 1.188],
      [-0.015, 1.215],
    ]),
    crease([
      [0.012, 1.188],
      [0.015, 1.215],
    ]),
    ...(age > 0.6
      ? [
          ...[1.252, 1.278, 1.302].map((y, i) =>
            crease([
              [-0.105 + 0.014 * i, y - 0.006],
              [-0.04, y + 0.004],
              [0.04, y + 0.002],
              [0.105 - 0.014 * i, y - 0.007],
            ]),
          ),
          ...[1, -1].map((sign) =>
            crease([
              [sign * 0.05, 1.03],
              [sign * 0.08, 1.0],
              [sign * 0.083, 0.946],
            ]),
          ),
        ]
      : []),
  ]
  return [head, ...eyes, mouth, nose, ...lines]
}

/* Hair and hats */

/** Heavy strands from where the hair is parted, down to their tips. */
const strands = (
  all: readonly Readonly<{
    from: readonly [round: number, up: number]
    to: readonly [round: number, up: number]
    thick?: number
    /** How far its tip stands off. */
    flick?: number
  }>[],
  color: number,
) =>
  all.map(({ from, to, thick = 0.05, flick = 0.03 }, i) =>
    roll(
      [0, 0.3, 0.62, 0.86, 1].map((share) =>
        onHead(
          from[0] + (to[0] - from[0]) * share ** 1.3,
          from[1] + (to[1] - from[1]) * share,
          0.03 - 0.006 * share + flick * share ** 4,
        ),
      ),
      lockOf(thick),
      mixed(color, i % 3 ? 0x000000 : 0xd09a70, i % 3 ? 0.1 * (i % 3) : 0.05),
      { steps: 11, sides: 8, flat: 0.62, around: "head" },
    ),
  )

/** Where the hair ends: high over the face, before the ears, and low at the neck. */
const hairline =
  (face: number, neck = -0.5) =>
  (round: number) => {
    const aside = Math.min(1, Math.max(0, (Math.abs(round) - 0.75) / 1.1))
    return face + (neck - face) * aside * aside * (3 - 2 * aside)
  }

/** Dark, unkempt, and over one eye. */
const messy = () => {
  const edge = hairline(0.72)
  return [
    capOf(edge, (_, v) => 0.02 + 0.02 * v, COLORS.brown),
    ...strands(
      [
        ...Array.from({ length: 17 }, (_, i) => {
          const round = -2.95 + (i / 16) * 5.9
          const wild = 0.16 * Math.sin(i * 7.3)
          return {
            from: [round * 0.55 + 0.3, 1.42] as const,
            to: [round + wild, edge(round) - 0.12 + 0.6 * wild] as const,
            ...{ thick: 0.056, flick: 0.045 + 0.03 * Math.sin(i * 4.1) },
          }
        }),
        ...Array.from({ length: 10 }, (_, i) => {
          const round = -2.6 + (i / 9) * 5.2
          return {
            from: [round * 0.4 - 0.2, 1.5] as const,
            to: [round + 0.2, Math.max(0.35, edge(round) + 0.4)] as const,
            ...{ thick: 0.05, flick: 0.05 },
          }
        }),
        // The fringe, swept to one side
        { from: [0.75, 1.15], to: [-0.4, 0.6], thick: 0.054 },
        { from: [0.6, 1.1], to: [-0.8, 0.42], thick: 0.05 },
        { from: [0.65, 1.1], to: [0.8, 0.46], thick: 0.05 },
      ],
      COLORS.brown,
    ),
  ]
}

/** Pulled back into a knot, with strands that got away. */
const bun = () => {
  const edge = hairline(0.72)
  const [x, y, z] = onHead(Math.PI - 0.5, 0.62, 0.09)
  return [
    capOf(edge, (_, v) => 0.02 + 0.012 * v, COLORS.brown),
    ...strands(
      Array.from({ length: 15 }, (_, i) => {
        const round = -2.1 + (i / 14) * 4.2
        return {
          from: [round * 0.97, edge(round) + 0.06] as const,
          to: [round * 0.92 + 0.5, 1.36] as const,
          ...{ thick: 0.043, flick: -0.015 },
        }
      }),
      COLORS.brown,
    ),
    ...strands(
      [
        { from: [0.2, 1.05], to: [-0.74, 0.5], thick: 0.047, flick: 0 },
        { from: [0.25, 1.05], to: [-1.05, -0.08], thick: 0.036, flick: 0.01 },
        { from: [0.1, 1.05], to: [0.86, 0.46], thick: 0.047, flick: 0 },
        { from: [0.1, 1.05], to: [1.1, -0.28], thick: 0.03, flick: 0.01 },
      ],
      COLORS.brown,
    ),
    felted(
      lump([x, y, z], [0.1, 0.096, 0.092], COLORS.brown, {
        sides: 14,
        rings: 10,
      }),
    ),
    ...[0.3, 1.2, 2.2].map((tilt, i) =>
      roll(
        Array.from({ length: 9 }, (_, step): Corner3 => {
          const turn = (step / 8) * TURN * 0.85 + i * 2
          return [
            x + 0.084 * Math.cos(turn),
            y + 0.084 * Math.sin(turn) * Math.cos(tilt),
            z + 0.084 * Math.sin(turn) * Math.sin(tilt),
          ]
        }),
        ...([sausage(0.026), mixed(COLORS.brown, 0xd09a70, 0.1 * i)] as const),
      ),
    ),
  ]
}

/** Grey curls around a high forehead. */
const curls = () => {
  const edge = (round: number) =>
    Math.abs(round) < 1.05
      ? 1.12 - 0.2 * Math.abs(round)
      : hairline(0.85, -0.55)(round)
  const all = [-0.42, -0.12, 0.18, 0.48, 0.78, 1.06, 1.36].flatMap(
    (up, row) => {
      const count = Math.max(3, Math.round(17 * Math.cos(up)))
      return Array.from({ length: count }, (_, i) => [
        -Math.PI + ((i + 0.5 * (row % 2)) / count) * TURN,
        up + 0.05 * Math.sin(i * 5.1 + row),
      ]).filter(([round, high]) => high > edge(round) + 0.04)
    },
  )
  return [
    capOf(edge, () => 0.018, COLORS.grey),
    ...all.map(([round, up], i) => {
      const size = 0.036 + 0.008 * Math.sin(i * 3.7)
      return roll(
        Array.from({ length: 8 }, (_, step) => {
          const turn = (step / 7) * TURN * 1.25 + i * 1.9
          const far = size * (1 - 0.07 * step)
          return onHead(
            round +
              (far * Math.cos(turn)) / (0.26 * Math.max(0.35, Math.cos(up))),
            up + (far * Math.sin(turn)) / 0.26,
            0.03 + 0.004 * step,
          )
        }),
        sausage(0.0185),
        mixed(COLORS.grey, i % 2 ? 0xd8d0c8 : 0x5a5250, 0.22),
        { steps: 13, sides: 6 },
      )
    }),
  ]
}

/** A knitted hat with its edge turned up. */
const beanie = () => {
  const edge = (round: number) => 0.56 - 0.17 * (1 - Math.cos(round))
  const ribs = (round: number) => 0.0065 * Math.cos(round * 26)
  return [
    capOf(
      edge,
      (round, v) => 0.034 + ribs(round) + 0.03 * v,
      ...([COLORS.wool, [104, 10]] as const),
    ),
    felted(
      surface(
        ...([104, 8] as const),
        (u, v) => {
          const round = (u - 0.5) * TURN
          const swell = Math.sin(Math.PI * v)
          return onHead(
            round,
            edge(round) - 0.1 + 0.44 * v,
            0.024 + 0.04 * swell ** 0.6 + ribs(round),
          )
        },
        mixed(COLORS.wool, 0xffffff, 0.03),
      ),
    ),
    // Some hair before the ears
    ...strands(
      [1, -1].map((sign) => ({
        from: [sign * 1.25, 0.32] as const,
        to: [sign * 1.12, -0.12] as const,
        ...{ thick: 0.03, flick: 0 },
      })),
      COLORS.brown,
    ),
  ]
}

/** Straight to the chin, with a fringe. */
const bob = () => {
  const edge = hairline(0.6, -0.55)
  return [
    capOf(edge, (_, v) => 0.022 + 0.018 * v, COLORS.rust),
    ...strands(
      [
        ...Array.from({ length: 19 }, (_, i) => {
          const round = -Math.PI + 0.85 + (i / 18) * (TURN - 1.7)
          const away = round > 0 ? round + 0.0 : round
          const back = away + Math.PI
          return {
            from: [back, 1.45] as const,
            to: [back, -0.62 + 0.05 * Math.sin(i * 5)] as const,
            ...{ thick: 0.05, flick: 0.012 },
          }
        }),
        ...[-0.72, -0.45, -0.18, 0.1, 0.38, 0.66].map((round) => ({
          from: [round * 0.7, 1.35] as const,
          to: [round, 0.52] as const,
          ...{ thick: 0.047, flick: 0 },
        })),
      ],
      COLORS.rust,
    ),
  ]
}

/** A flat cap over short grey hair, and a moustache. */
const flatCap = () => {
  const cloth = mixed(COLORS.slate, 0x000000, 0.25)
  return [
    capOf(hairline(0.6, -0.4), () => 0.01, COLORS.dark, [30, 7]),
    felted(
      surface(
        ...([40, 9] as const),
        (u, v) => {
          const round = (u - 0.5) * TURN
          const from = 0.42 + 0.14 * Math.cos(round)
          const up = from + (Math.PI / 2 - from) * v
          const [x, y, z] = onHead(
            round,
            up,
            0.032 + 0.055 * Math.sin(Math.PI * v) ** 0.7,
          )
          // Flat on top, and drawn to the front
          return [
            x,
            SKULL.y + (y - SKULL.y) * 0.95,
            z + 0.035 * Math.sin(Math.PI * v),
          ]
        },
        cloth,
      ),
    ),
    felted(
      lump(
        [0, 1.262, 0.262],
        [0.17, 0.02, 0.085],
        mixed(cloth, 0x000000, 0.2),
        {
          ...{ back: -0.3, sides: 16, rings: 7 },
        },
      ),
    ),
    ...[1, -1].map((sign) =>
      roll(
        [
          onFace(sign * 0.004, 1.018, 0.012),
          onFace(sign * 0.045, 1.012, 0.018),
          onFace(sign * 0.088, 0.982, 0.012),
        ],
        lockOf(0.024),
        ...([COLORS.dark, { steps: 9 }] as const),
      ),
    ),
  ]
}

/* Clothes */

const DEEP = 0.82
/** How wide a coat is at each height. */
const COAT = [
  [0.205, 0.2],
  [0.222, 0.215],
  [0.222, 0.3],
  [0.21, 0.42],
  [0.198, 0.55],
  [0.186, 0.65],
  [0.155, 0.725],
  [0.105, 0.785],
  [0.07, 0.81],
] as const
const coatAt = (height: number) => {
  const next = COAT.findIndex(([, y]) => y >= height)
  if (next === 0) return COAT[0][0]
  if (next < 0) return COAT.at(-1)![0]
  const [[from, low], [to, high]] = [COAT[next - 1], COAT[next]]
  return from + ((to - from) * (height - low)) / (high - low)
}
const onCoat = (round: number, height: number, out = 0): Corner3 => {
  const far = coatAt(height) + out
  return [Math.sin(round) * far, height, Math.cos(round) * far * DEEP]
}

/** A ring of wool that lies around the neck, higher at the back. */
const aroundNeck = (
  [wide, y, thick]: readonly [number, number, number],
  color: number,
  slant = 0.02,
) =>
  roll(
    Array.from({ length: 12 }, (_, i): Corner3 => {
      const turn = (i / 12) * TURN
      return [
        Math.sin(turn) * wide,
        y - Math.cos(turn) * slant + 0.006 * Math.sin(3 * turn + y * 40),
        Math.cos(turn) * wide * 0.92 + 0.012,
      ]
    }),
    // Knitted
    (share) => thick * (1 + 0.05 * Math.cos(share * TURN * 22)),
    ...([color, { steps: 88, sides: 9, closed: true }] as const),
  )
const scarf = (color: number, hangs: boolean) => [
  aroundNeck([0.158, 0.79, 0.048], color),
  aroundNeck([0.147, 0.848, 0.044], mixed(color, 0x000000, 0.12), 0.026),
  ...(hangs
    ? [
        roll(
          [
            onCoat(0.18, 0.77, 0.05),
            onCoat(0.2, 0.68, 0.032),
            onCoat(0.17, 0.57, 0.026),
            onCoat(0.18, 0.47, 0.024),
          ],
          (share) =>
            (share > 0.97 ? 0.02 : 0.058) *
            (1 + 0.05 * Math.cos(share * TURN * 9)),
          ...([
            color,
            { steps: 36, sides: 12, flat: 0.34, around: "body" },
          ] as const),
        ),
      ]
    : []),
]
/** A hood that nobody has up lies thick at the back. */
const hood = (color: number) => [
  roll(
    [
      onCoat(0.42, 0.66, 0.02),
      onCoat(0.75, 0.75, 0.03),
      [0.17, 0.815, -0.03],
      [0.1, 0.835, -0.155],
      [-0.1, 0.835, -0.155],
      [-0.17, 0.815, -0.03],
      onCoat(-0.75, 0.75, 0.03),
      onCoat(-0.42, 0.66, 0.02),
    ],
    (share) => 0.026 + 0.05 * Math.sin(Math.PI * share) ** 1.2,
    ...([color, { steps: 34, sides: 10 }] as const),
  ),
]
const collar = (color: number) => [
  aroundNeck([0.1, 0.812, 0.04], COLORS.shirt, 0.01),
  ...[1, -1].map((sign) =>
    roll(
      [
        onCoat(sign * 2.6, 0.77, 0.02),
        onCoat(sign * 1.4, 0.775, 0.03),
        onCoat(sign * 0.62, 0.745, 0.026),
        onCoat(sign * 0.3, 0.66, 0.016),
        onCoat(sign * 0.12, 0.57, 0.006),
      ],
      (share) => 0.044 * Math.min(1, 4 * share + 0.4) * (1 - 0.6 * share ** 3),
      ...([
        mixed(color, 0xb08a60, 0.1),
        { steps: 20, flat: 0.42, around: "body" },
      ] as const),
    ),
  ),
]
/** A bag on a strap, across the chest. */
const satchel = () => {
  const { leather, brass } = COLORS
  const edge = mixed(leather, 0x3a1c10, 0.45)
  const bag = [
    block(
      { x: -0.075, z: -0.03, width: 0.15, depth: 0.06 },
      -0.07,
      0.14,
      leather,
      0.026,
    ),
    block(
      { x: -0.079, z: -0.028, width: 0.158, depth: 0.066 },
      0.004,
      0.07,
      mixed(leather, 0xffffff, 0.08),
      0.024,
    ),
    block(
      { x: -0.014, z: 0.03, width: 0.028, depth: 0.014 },
      -0.026,
      0.044,
      edge,
      0,
    ),
    block(
      { x: -0.011, z: 0.04, width: 0.022, depth: 0.008 },
      -0.014,
      0.018,
      brass,
      0,
    ),
  ].map((shape) =>
    felted(shape.rotateY(0.55).translate(...onCoat(0.72, 0.4, 0.045)), 0.6),
  )
  const strap = [
    [0.9, 0.46],
    [0.5, 0.54],
    [0.1, 0.62],
    [-0.35, 0.7],
    [-0.9, 0.755],
    [-2, 0.755],
    [-2.8, 0.66],
    [-3.6, 0.56],
    [-4.7, 0.47],
  ].map(([round, y]) => onCoat(round, y, 0.014))
  return [
    ...bag,
    roll(
      strap,
      () => 0.02,
      ...([
        leather,
        { steps: 44, sides: 6, flat: 0.5, around: "body" },
      ] as const),
    ),
  ]
}

const pocket = (round: number, y: number, color: number) => {
  const [wide, tall] = [0.27, 0.052]
  const sheet = (
    from: number,
    to: number,
    out: number,
    tone: number,
    more = 0,
  ) =>
    felted(
      surface(
        ...([5, 4] as const),
        (u, v) => {
          const rim = Math.min(u, 1 - u, v, 1 - v) > 0 ? out : 0.001
          return onCoat(
            round + (u - 0.5) * 2 * (wide + more),
            from + (to - from) * v,
            rim,
          )
        },
        tone,
      ),
    )
  return [
    sheet(y - tall, y + tall, 0.012, mixed(color, 0x000000, 0.1)),
    sheet(
      y + tall * 0.25,
      y + tall * 1.15,
      0.021,
      mixed(color, 0xb08a60, 0.08),
      0.025,
    ),
  ]
}

const bodyOf = ({ coat, stout = 1, neck, more, gloves }: Look) => {
  const dark = mixed(coat, 0x000000, 0.38)
  const heights = [
    ...COAT.map(([, y]) => y),
    ...[0.25, 0.36, 0.48, 0.6, 0.69, 0.755],
  ].sort((a, b) => a - b)
  const cloth = felted(
    surface(
      ...([44, heights.length] as const),
      (u, v) => {
        const [round, row] = [(u - 0.5) * TURN, Math.round(v * heights.length)]
        // Closed underneath
        if (row === 0) return [0, 0.23, 0]
        const y = heights[row - 1]
        const low = Math.max(0, (0.5 - y) / 0.3)
        const folds =
          0.007 * low * Math.cos(round * 9 + 1) +
          0.004 * noiseAt(round, y * 3, 1)
        return onCoat(round, y, folds)
      },
      coat,
    ),
  )
  const wide = (shape: BufferGeometry) => shape.scale(stout, 1, stout)
  const front = [0.215, 0.32, 0.45, 0.58, 0.7]
  const buttons = [0.31, 0.42, 0.53].map((y) =>
    lump(onCoat(0.13, y, 0.011), [0.015, 0.015, 0.008], dark),
  )
  return [
    ...withCoat(
      [
        cloth,
        // Where it is done up, and its hem
        roll(
          front.map((y) => onCoat(0.03, y, 0.002)),
          () => 0.0065,
          dark,
          { sides: 5 },
        ),
        roll(
          Array.from({ length: 16 }, (_, i) =>
            onCoat((i / 16) * TURN, 0.222, 0),
          ),
          ...([() => 0.013, mixed(coat, 0x000000, 0.12)] as const),
          { steps: 40, sides: 6, closed: true },
        ),
        ...[1, -1].flatMap((sign) => pocket(sign * 0.72, 0.345, coat)),
        ...buttons,
      ].map(wide),
    ),
    ...withBody([...neck(), ...(more?.() ?? [])].map(wide)),
    ...limbs(ARM, (x, sign) => {
      const out = x + sign * 0.062 * stout
      const ends = x + sign * 0.045 * stout
      return [
        roll(
          [
            [x + sign * 0.03, BODY.shoulder.y + 0.03, 0],
            [out, BODY.shoulder.y - 0.035, 0],
            [out + sign * 0.008, ARM.bends, -0.004],
            [ends, HAND + 0.05, 0],
          ],
          (share) => (share > 0.98 ? 0.045 : 0.063 * Math.min(1, 0.72 + share)),
          ...([coat, { steps: 16, sides: 11 }] as const),
        ),
        roll(
          Array.from({ length: 9 }, (_, i): Corner3 => {
            const turn = (i / 9) * TURN
            return [
              ends + 0.05 * Math.cos(turn),
              HAND + 0.066,
              0.05 * Math.sin(turn),
            ]
          }),
          ...([() => 0.02, mixed(coat, 0xc09a70, 0.18)] as const),
          { steps: 18, sides: 7, closed: true },
        ),
        felted(
          lump([ends, HAND - 0.004, 0], [0.047, 0.06, 0.052], gloves, {
            sides: 12,
            rings: 9,
          }),
        ),
        felted(
          lump(
            [ends - sign * 0.032, HAND + 0.014, 0.036],
            [0.019, 0.034, 0.021],
            gloves,
            {
              ...{ back: -0.6, tilt: sign * 0.35 },
            },
          ),
        ),
      ]
    }),
    ...limbs(LEG, (x) => {
      const at = x * 1.55
      return [
        roll(
          [
            [at, 0.38, 0],
            [at, 0.24, 0],
            [at, 0.12, 0],
          ],
          ...([
            (share: number) => 0.066 + 0.006 * Math.sin(share * 14),
            COLORS.trousers,
          ] as const),
          { steps: 10, sides: 11 },
        ),
        // Turned up over the boots
        roll(
          Array.from({ length: 9 }, (_, i): Corner3 => {
            const turn = (i / 9) * TURN
            return [at + 0.058 * Math.cos(turn), 0.138, 0.058 * Math.sin(turn)]
          }),
          ...([() => 0.021, mixed(COLORS.trousers, 0xc09a70, 0.18)] as const),
          { steps: 18, sides: 7, closed: true },
        ),
      ]
    }),
    ...SIDES.flatMap((side) => {
      const x = signOf(side) * BODY.hip.x * 1.55
      const { boots, sole } = COLORS
      const round = { sides: 14, rings: 10 }
      return [
        lump([x, 0.014, 0.034], [0.074, 0.016, 0.112], sole, round),
        lump([x, 0.052, 0.062], [0.069, 0.05, 0.082], boots, round),
        lump([x, 0.076, -0.008], [0.06, 0.066, 0.062], boots, round),
        ...[0.028, 0.05, 0.07].map((z, i) =>
          roll(
            [
              [x - 0.03, 0.112 - 0.011 * i, z + 0.008],
              [x, 0.121 - 0.011 * i, z + 0.012],
              [x + 0.03, 0.112 - 0.011 * i, z + 0.008],
            ],
            ...([
              sausage(0.0065),
              mixed(boots, 0x000000, 0.5),
              { sides: 5 },
            ] as const),
          ),
        ),
      ].map((shape) => moveWith(felted(shape, 0.7), `${side}Foot`))
    }),
  ]
}

const makePerson = (look: Look) =>
  join([
    ...bodyOf(look),
    ...[...faceOf(look), ...look.top()].map((shape) =>
      shape.hasAttribute("skinIndex") ? shape : moveWith(shape, "head"),
    ),
  ])

/** Whoever plays: the one with the satchel, and the one with the yellow scarf. */
const PLAYERS: readonly Look[] = [
  {
    ...{ skin: COLORS.skin, brow: COLORS.brown, top: messy },
    ...{ coat: COLORS.umber, neck: () => collar(COLORS.umber) },
    ...{ more: satchel, gloves: 0x65493c },
  },
  {
    ...{ skin: COLORS.pale, brow: COLORS.rust, top: bob },
    ...{ coat: COLORS.teal, neck: () => scarf(COLORS.mustard, true) },
    gloves: 0x65493c,
  },
]
const FOLK = {
  mother: {
    ...{ skin: COLORS.skin, brow: COLORS.brown, top: bun },
    ...{ coat: COLORS.coat, neck: () => scarf(COLORS.wine, false) },
    gloves: COLORS.skin,
  },
  son: {
    ...{ skin: COLORS.skin, brow: COLORS.brown, age: 0, top: beanie },
    ...{ coat: COLORS.umber, neck: () => hood(COLORS.umber) },
    gloves: COLORS.skin,
  },
  mechanic: {
    ...{ skin: COLORS.old, brow: COLORS.dark, age: 0.7, top: flatCap },
    ...{ coat: COLORS.slate, stout: 1.1, neck: () => collar(COLORS.slate) },
    gloves: COLORS.old,
  },
  cook: {
    ...{ skin: COLORS.old, brow: 0x6e6460, age: 1, top: curls },
    coat: COLORS.moss,
    neck: () => [...hood(COLORS.moss), ...scarf(COLORS.wine, true)],
    gloves: 0x65493c,
  },
} satisfies Readonly<Record<string, Look>>

export const makeFeltPlayers = () => PLAYERS.map(makePerson)

const made = new Map<keyof typeof FOLK, BufferGeometry>()
/** Who lives in the diner, each made once. */
export const feltFolk = (who: keyof typeof FOLK): BufferGeometry => {
  const shape = made.get(who) ?? makePerson(FOLK[who])
  made.set(who, shape)
  return shape
}
