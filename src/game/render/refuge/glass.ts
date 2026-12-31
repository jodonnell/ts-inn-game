import { BufferAttribute, Color, type BufferGeometry } from "three"
import { ARM, HAND, limbs, LEG, withBody } from "@/src/shared/render/bodies"
import { moveWith, type Joint } from "@/src/shared/render/figures"
import {
  cover,
  join,
  rod,
  spindle,
  surface,
  type Corner,
  type Corner3,
} from "@/src/shared/render/shapes"
import { BODY, SIDES, signOf } from "@/src/shared/render/stance"

/*
 * People of leaded glass: one great calm shape for a head, with eyes that glow
 * out of the dark, on a squat little body. Few panes, and thick lead around
 * them. They have the joints of everybody else.
 */

const LEAD = 0x0d0914
const NIGHT = 0x120a24
/** How thick the lead is around somebody, and between two panes. */
const THICK = { around: 0.02, between: 0.012 }
const TURN = 2 * Math.PI

/** The colour of a pane, of its shadow and of its light. */
export type Glass = Readonly<{ color: number; deep: number; high: number }>

/** How wide something round is at each height, from its foot. */
type Profile = readonly Corner[]
const widthAt = (profile: Profile, height: number) => {
  const next = profile.findIndex(([, y]) => y >= height)
  if (next === 0) return profile[0][0]
  if (next < 0) return profile.at(-1)![0]
  const [[from, low], [to, high]] = [profile[next - 1], profile[next]]
  return high === low
    ? to
    : from + ((to - from) * (height - low)) / (high - low)
}
type Round = Readonly<{
  profile: Profile
  /** How deep it is, as a share of how wide. */
  deep?: number
}>
/** A place on it, so far round to their left from the front. */
const on = (
  { profile, deep = 1 }: Round,
  round: number,
  height: number,
  out = 0,
): Corner3 => {
  const far = widthAt(profile, height) + out
  return [Math.sin(round) * far, height, Math.cos(round) * far * deep]
}

/** The same from outside in: only its far side is seen, as a line all around. */
const leadAround = (shape: BufferGeometry, thick = THICK.around) => {
  const lead = shape.clone()
  const { array: from } = shape.getAttribute("position")
  const { array: ways } = shape.getAttribute("normal")
  const { array: to } = lead.getAttribute("position")
  const colors = lead.getAttribute("color")
  const dark = new Color(LEAD)
  for (let i = 0; i < colors.count; i += 1) {
    // The second corner of each triangle changes places with the third.
    const other = i + [0, 1, -1][i % 3]
    for (let by = 0; by < 3; by += 1) {
      to[i * 3 + by] = from[other * 3 + by] + ways[other * 3 + by] * thick
    }
    colors.setXYZ(i, dark.r, dark.g, dark.b)
  }
  return lead
}

/** Light falls on glass from above, and each pane is a little unlike the next. */
const stain = (
  shape: BufferGeometry,
  glassAt: (x: number, y: number, z: number) => Glass & { pane?: number },
  [low, high]: readonly [number, number],
) => {
  const places = shape.getAttribute("position")
  const colors = shape.getAttribute("color")
  const color = new Color()
  for (let i = 0; i < places.count; i += 3) {
    const middle = ([0, 1, 2] as const).map(
      (axis) =>
        (places.getComponent(i, axis) +
          places.getComponent(i + 1, axis) +
          places.getComponent(i + 2, axis)) /
        3,
    )
    const glass = glassAt(middle[0], middle[1], middle[2])
    const pane = glass.pane ?? 0
    const own = 0.9 + 0.2 * Math.abs(Math.sin(pane * 12.9898 + 1))
    for (let by = i; by < i + 3; by += 1) {
      const [x, y, z] = [places.getX(by), places.getY(by), places.getZ(by)]
      const up = Math.min(1, Math.max(0, (y - low) / (high - low || 1)))
      const streak = 0.12 * Math.sin(x * 23 + y * 31 + z * 17 + pane * 2)
      color.set(glass.color)
      const lit = up + streak
      if (lit > 0.5) color.lerp(new Color(glass.high), (lit - 0.5) * 1.1)
      else color.lerp(new Color(glass.deep), (0.5 - lit) * 1.3)
      color.multiplyScalar(own)
      colors.setXYZ(by, color.r, color.g, color.b)
    }
  }
  return cover(shape, "plain", 0.8)
}

type Panes = Readonly<{
  glass: Glass
  /** Where it is cut all the way up, by how far round, and across, by the height. */
  up?: readonly number[]
  across?: readonly number[]
  /** Other glass above the first cut across, and so on. */
  rows?: readonly Glass[]
  /** So many folds go up it, each this deep. */
  folds?: readonly [count: number, by: number]
}>

/** Something round of panes, with lead around it and between them. */
const roundGlass = (it: Round, panes: Panes): BufferGeometry[] => {
  const { glass, up = [], across = [], rows = [], folds } = panes
  const { profile } = it
  const [low, high] = [profile[0][1], profile.at(-1)![1]]
  const cuts = [...up].sort((a, b) => a - b)
  const steps = 14
  // Rows at each bend of its outline, and some between them
  const heights = [
    ...profile.map(([, y]) => y),
    ...Array.from(
      { length: steps },
      (_, i) => low + (i / steps) * (high - low),
    ),
  ]
    .sort((a, b) => a - b)
    .filter((y, i, all) => i === 0 || y - all[i - 1] > 1e-4)
  const last = heights.length - 1
  const fold = (round: number) =>
    folds ? folds[1] * Math.cos(round * folds[0]) : 0
  const at = (u: number, v: number) => {
    const round = (u - 0.5) * TURN
    return on(it, round, heights[Math.round(v * last)], fold(round))
  }
  const shape = surface(folds ? folds[0] * 4 : 32, last, at, 0)
  const paneOf = (x: number, y: number, z: number) => {
    const round = Math.atan2(x, z / (it.deep ?? 1))
    const column = cuts.filter((cut) => cut < round).length % (cuts.length || 1)
    const row = across.filter((cut) => cut < y).length
    return { ...(rows[row - 1] ?? glass), pane: column + 5 * row }
  }
  const lead = leadAround(shape)
  const lines = [
    ...cuts.map((round) => {
      const spots = heights
        .filter((_, i) => i % 2 === 0 || i === last)
        .map((y) => on(it, round, y, fold(round) + 0.002))
      return rod(spots, THICK.between, LEAD)
    }),
    ...across.map((y) =>
      rod(
        Array.from({ length: 25 }, (_, i) => on(it, (i / 24) * TURN, y, 0.002)),
        ...([THICK.between, LEAD, 32] as const),
      ),
    ),
  ]
  return [stain(shape, paneOf, [low, high]), lead, ...lines]
}

/** One pane with lead around it, turned on a lathe where it stands. */
const knob = (
  profile: Profile,
  glass: Glass,
  { x = 0, z = 0 } = {},
  sides = 12,
) => {
  const shape = spindle({ x, z }, profile, 0, sides)
  const lead = leadAround(shape)
  const range = [profile[0][1], profile.at(-1)![1]] as const
  return [stain(shape, () => glass, range), lead]
}

/** A bent bar of glass, as handles and spouts are. */
const bar = (through: readonly Corner3[], thick: number, glass: Glass) => {
  const shape = rod(through, thick, 0, 6 * through.length)
  const heights = through.map(([, y]) => y)
  const lead = leadAround(shape, 0.016)
  return [
    stain(shape, () => glass, [Math.min(...heights), Math.max(...heights)]),
    lead,
  ]
}

const EYE_BONE = { x: 0.146, y: 1.12 }

type Eyes = Readonly<{
  /** The middle of the dark that they look out of, and half its size. */
  y: number
  round: number
  tall: number
  /** How far round each eye is, and half its size. */
  apart: number
  wide: number
  high: number
  isRound?: boolean
  glow?: number
}>

/** A patch on something round, with its corners as round as that. */
const patch = (
  it: Round,
  middle: Readonly<{ round: number; y: number }>,
  [wide, tall]: readonly [number, number],
  out: number,
  color: number,
  square = 4,
) =>
  surface(
    ...([16, 3] as const),
    (u, v) => {
      const turn = u * TURN
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
      const far =
        (Math.abs(cos) ** square + Math.abs(sin) ** square) ** (-1 / square)
      // From its rim to its middle
      const share = 1 - v
      return on(
        it,
        middle.round + cos * far * wide * share,
        middle.y + sin * far * tall * share,
        out,
      )
    },
    color,
  )

const eyesIn = (it: Round, eyes: Eyes): BufferGeometry[] => {
  const { y, round, tall, apart, wide, high, isRound, glow = 0xffe27a } = eyes
  const dark = patch(it, { round: 0, y }, [round, tall], 0.012, NIGHT)
  const rim = rod(
    Array.from({ length: 29 }, (_, i) => {
      const turn = (i / 28) * TURN
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
      const far = (cos ** 4 + sin ** 4) ** (-1 / 4)
      return on(it, cos * far * round, y + sin * far * tall, 0.01)
    }),
    ...([0.012, LEAD, 40] as const),
  )
  const each = SIDES.flatMap((side) => {
    const middle = { round: signOf(side) * apart, y }
    const light = patch(
      ...([it, middle, [wide, high], 0.02, glow, isRound ? 2 : 6] as const),
    )
    const colors = light.getAttribute("color")
    // They are seen in the dark.
    for (let i = 0; i < colors.array.length; i += 1) colors.array[i] *= 5
    colors.needsUpdate = true
    const lid = patch(
      ...([it, middle, [wide * 1.25, high * 1.25], 0.028, NIGHT] as const),
    )
    return [moveWith(light, "head"), moveWith(lid, `${side}Lid`)]
  })
  return [dark, rim, ...each]
}

const shine = (color: number, deep: number, high: number): Glass => ({
  ...{ color, deep, high },
})
const GLASS = {
  gold: shine(0xffc23a, 0xc0702a, 0xfff0a8),
  bronze: shine(0xe39a35, 0x8a3a34, 0xffcf58),
  silver: shine(0xb9cfe6, 0x5a5cae, 0xf2f8ff),
  teal: shine(0x23a59a, 0x144a78, 0x7ae8d0),
  olive: shine(0x7f8c35, 0x2f4a52, 0xd8d870),
  wine: shine(0xb8324a, 0x55194f, 0xff8a6a),
  cream: shine(0xffe2a6, 0xc8773f, 0xfff6d8),
  mint: shine(0x58c9a4, 0x1e6480, 0xc4ffd8),
  copper: shine(0xd9703f, 0x6e2a48, 0xffb870),
  lilac: shine(0xa57ade, 0x47329a, 0xe6c4ff),
  plum: shine(0x5b3a78, 0x2a1a50, 0xa87ad0),
  blue: shine(0x3f78d0, 0x23307e, 0x8ad0ff),
  leather: shine(0x7a3f2a, 0x3f1a30, 0xd88a50),
  skin: shine(0xb8764a, 0x6a3440, 0xf0b080),
} as const

type Person = Readonly<{
  helm: Round
  panes: Panes
  eyes: Eyes
  /** Whatever makes the shape what it is: a knob, a handle or a spout. */
  more: () => BufferGeometry[]
  tunic: Glass
  belt?: Glass
  sleeve: Glass
  legs: Glass
  boots: Glass
}>

const TUNIC: Round = {
  profile: [
    [0.02, 0.23],
    [0.175, 0.235],
    [0.2, 0.3],
    [0.185, 0.42],
    [0.165, 0.55],
    [0.15, 0.66],
    [0.1, 0.76],
    [0.05, 0.79],
  ],
  deep: 0.88,
}

const bodyOf = ({ tunic, belt, sleeve, legs, boots }: Person) => {
  const band: Round = {
    profile: [
      [0.17, 0.395],
      [0.2, 0.4],
      [0.196, 0.46],
      [0.165, 0.465],
    ],
    deep: 0.88,
  }
  return [
    ...withBody([
      ...roundGlass(TUNIC, { glass: tunic, up: [-1.9, 0, 1.9] }),
      ...(belt
        ? [
            ...roundGlass(band, { glass: belt }),
            ...bar(
              [
                [-0.03, 0.43, 0.178],
                [0.03, 0.43, 0.178],
              ],
              ...([0.034, GLASS.gold] as const),
            ),
          ]
        : []),
    ]),
    ...limbs(ARM, (x) => [
      ...knob(
        [
          [0, HAND + 0.02],
          [0.058, HAND + 0.03],
          [0.06, HAND + 0.12],
          [0.056, ARM.bends],
          [0.058, BODY.shoulder.y - 0.05],
          [0.03, BODY.shoulder.y + 0.02],
          [0, BODY.shoulder.y + 0.03],
        ],
        ...([sleeve, { x }] as const),
      ),
      ...knob(
        [
          [0, HAND - 0.07],
          [0.04, HAND - 0.055],
          [0.056, HAND - 0.02],
          [0.05, HAND + 0.02],
          [0, HAND + 0.045],
        ],
        ...([GLASS.skin, { x }] as const),
      ),
    ]),
    ...limbs(LEG, (x) =>
      knob(
        [
          [0, 0.05],
          [0.062, 0.06],
          [0.068, 0.2],
          [0.068, 0.34],
          [0, 0.38],
        ],
        ...([legs, { x: x * 1.5 }] as const),
      ),
    ),
    ...SIDES.flatMap((side) => {
      const x = signOf(side) * BODY.hip.x * 1.55
      const profile: Profile = [
        [0, 0.004],
        [0.075, 0.006],
        [0.086, 0.04],
        [0.07, 0.09],
        [0.04, 0.12],
        [0, 0.125],
      ]
      return knob(profile, boots).map((shape) =>
        moveWith(
          shape.scale(1, 1, 1.4).translate(x, 0, 0.035),
          `${side}Foot` as Joint,
        ),
      )
    }),
  ]
}

/** Where a shape comes to a point it faces nowhere, and all light there would go out. */
const facingSomewhere = (shape: BufferGeometry) => {
  const ways = shape.getAttribute("normal")
  for (let i = 0; i < ways.count; i += 1) {
    const far = Math.hypot(ways.getX(i), ways.getY(i), ways.getZ(i))
    if (!(far > 0.01)) ways.setXYZ(i, 0, 1, 0)
  }
  return shape
}

const makePerson = (person: Person) => {
  const { helm, panes, eyes, more } = person
  const head = [...roundGlass(helm, panes), ...eyesIn(helm, eyes), ...more()]
  return facingSomewhere(
    join([
      ...bodyOf(person),
      ...head.map((shape) =>
        shape.hasAttribute("skinIndex") ? shape : moveWith(shape, "head"),
      ),
    ]),
  )
}

const EYES: Eyes = {
  ...{ y: EYE_BONE.y - 0.08, round: 0.66, tall: 0.095 },
  ...{ apart: 0.28, wide: 0.13, high: 0.054 },
}
/** A thick rim that runs around the foot of a head. */
const brim = (wide: number, y: number, tall: number, glass: Glass) =>
  roundGlass(
    {
      profile: [
        [wide * 0.8, y - 0.01],
        [wide, y],
        [wide * 1.02, y + tall * 0.5],
        [wide * 0.93, y + tall],
        [wide * 0.8, y + tall + 0.01],
      ],
    },
    { glass, up: [-2.6, -1.7, -0.85, 0, 0.85, 1.7, 2.6] },
  )

/** The bell of a reception, with what one strikes on its top. */
const bellhop = (): Person => ({
  helm: {
    profile: [
      [0.3, 0.8],
      [0.375, 0.82],
      [0.375, 0.95],
      [0.35, 1.1],
      [0.295, 1.23],
      [0.2, 1.33],
      [0.09, 1.38],
      [0, 1.39],
    ],
  },
  panes: { glass: GLASS.bronze, up: [-2.2, -0.9, 0.9, 2.2], across: [1.21] },
  eyes: EYES,
  more: () => [
    ...brim(0.43, 0.78, 0.075, GLASS.gold),
    ...knob(
      [
        [0.03, 1.36],
        [0.03, 1.43],
        [0.075, 1.44],
        [0.08, 1.475],
        [0.05, 1.5],
        [0, 1.505],
      ],
      GLASS.gold,
    ),
  ],
  ...{ tunic: GLASS.wine, belt: GLASS.leather, sleeve: GLASS.wine },
  ...{ legs: GLASS.plum, boots: GLASS.leather },
})

/** The silver cover of a dish. */
const server = (): Person => ({
  helm: {
    profile: [
      [0.32, 0.82],
      [0.39, 0.84],
      [0.4, 0.95],
      [0.375, 1.09],
      [0.31, 1.2],
      [0.2, 1.28],
      [0.08, 1.315],
      [0, 1.32],
    ],
  },
  panes: { glass: GLASS.silver, up: [-2.2, -0.9, 0.9, 2.2] },
  eyes: { ...EYES, y: 1.02 },
  more: () => [
    ...brim(0.46, 0.79, 0.055, GLASS.blue),
    ...bar(
      [
        [-0.09, 1.3, 0],
        [-0.08, 1.4, 0],
        [0, 1.44, 0],
        [0.08, 1.4, 0],
        [0.09, 1.3, 0],
      ],
      ...([0.024, GLASS.gold] as const),
    ),
  ],
  ...{ tunic: GLASS.olive, belt: GLASS.leather, sleeve: GLASS.olive },
  ...{ legs: GLASS.plum, boots: GLASS.leather },
})

/** A shade with a fringe, and it is a little too large. */
const lampshade = (): Person => ({
  helm: {
    profile: [
      [0.36, 0.84],
      [0.42, 0.85],
      [0.37, 0.98],
      [0.31, 1.13],
      [0.245, 1.28],
      [0.19, 1.42],
      [0.1, 1.425],
      [0, 1.427],
    ],
  },
  panes: {
    glass: GLASS.cream,
    up: [-2.6, -1.6, -0.75, 0.75, 1.6, 2.6],
    across: [1.24],
    rows: [GLASS.olive],
  },
  eyes: { ...EYES, y: 1.05, round: 0.64, tall: 0.085, apart: 0.29, wide: 0.12 },
  more: () => [
    ...brim(0.44, 0.83, 0.04, GLASS.olive),
    // Its fringe
    ...Array.from({ length: 18 }, (_, i) => {
      const turn = ((i + 0.5) / 18) * TURN
      const [x, z] = [Math.sin(turn) * 0.42, Math.cos(turn) * 0.42]
      return knob(
        [
          [0, 0.75],
          [0.024, 0.765],
          [0.02, 0.82],
          [0, 0.84],
        ],
        ...([GLASS.gold, { x, z }, 6] as const),
      )
    }).flat(),
  ],
  ...{ tunic: GLASS.olive, sleeve: GLASS.olive },
  ...{ legs: GLASS.plum, boots: GLASS.leather },
})

/** A saucepan upside down, as children wear one. */
const saucepan = (): Person => ({
  helm: {
    profile: [
      [0.3, 0.8],
      [0.355, 0.81],
      [0.355, 1.0],
      [0.35, 1.2],
      [0.32, 1.27],
      [0.2, 1.295],
      [0, 1.3],
    ],
  },
  panes: { glass: GLASS.mint, up: [-2.1, -0.95, 0.95, 2.1], across: [1.2] },
  eyes: { ...EYES, y: 1.03, wide: 0.125, high: 0.055, tall: 0.095 },
  more: () => [
    ...brim(0.385, 0.79, 0.045, GLASS.cream),
    ...bar(
      [
        [-0.33, 0.92, -0.1],
        [-0.52, 0.95, -0.17],
        [-0.76, 1.0, -0.25],
      ],
      ...([0.034, GLASS.leather] as const),
    ),
  ],
  ...{ tunic: GLASS.wine, belt: GLASS.leather, sleeve: GLASS.wine },
  ...{ legs: GLASS.blue, boots: GLASS.leather },
})

/** A boiler with its rivets, and a wheel on top to let the steam off. */
const boiler = (): Person => ({
  helm: {
    profile: [
      [0.28, 0.8],
      [0.35, 0.81],
      [0.355, 1.0],
      [0.355, 1.2],
      [0.31, 1.33],
      [0.2, 1.41],
      [0.08, 1.435],
      [0, 1.44],
    ],
  },
  panes: { glass: GLASS.copper, up: [-2.1, -0.95, 0.95, 2.1], across: [1.22] },
  eyes: { ...EYES, y: 1.05, tall: 0.07, high: 0.034, wide: 0.13 },
  more: () => [
    ...brim(0.385, 0.79, 0.06, GLASS.blue),
    ...Array.from({ length: 12 }, (_, i) => {
      const turn = ((i + 0.5) / 12) * TURN
      return knob(
        [
          [0, 1.15],
          [0.018, 1.158],
          [0.018, 1.178],
          [0, 1.186],
        ],
        GLASS.gold,
        { x: Math.sin(turn) * 0.357, z: Math.cos(turn) * 0.357 },
        6,
      )
    }).flat(),
    ...knob(
      [
        [0.03, 1.42],
        [0.03, 1.5],
        [0, 1.51],
      ],
      GLASS.gold,
    ),
    ...bar(
      Array.from({ length: 13 }, (_, i): Corner3 => {
        const turn = (i / 12) * TURN
        return [0.12 * Math.sin(turn), 1.5, 0.12 * Math.cos(turn)]
      }),
      ...([0.02, GLASS.wine] as const),
    ),
    ...[0, Math.PI / 2].flatMap((turn) =>
      bar(
        [
          [-0.12 * Math.cos(turn), 1.5, -0.12 * Math.sin(turn)],
          [0.12 * Math.cos(turn), 1.5, 0.12 * Math.sin(turn)],
        ],
        ...([0.012, GLASS.wine] as const),
      ),
    ),
  ],
  ...{ tunic: GLASS.blue, belt: GLASS.leather, sleeve: GLASS.blue },
  ...{ legs: GLASS.leather, boots: GLASS.plum },
})

/** A teapot, with round eyes for the glasses that she wore. */
const teapot = (): Person => ({
  helm: {
    profile: [
      [0.2, 0.8],
      [0.3, 0.82],
      [0.385, 0.92],
      [0.405, 1.04],
      [0.375, 1.17],
      [0.29, 1.27],
      [0.2, 1.31],
      [0.1, 1.355],
      [0, 1.37],
    ],
  },
  panes: {
    glass: GLASS.lilac,
    ...{ up: [-2.2, -0.95, 0.95, 2.2], across: [1.285], rows: [GLASS.gold] },
  },
  eyes: {
    ...{ y: 1.06, round: 0.64, tall: 0.105, apart: 0.28 },
    ...{ wide: 0.16, high: 0.062, isRound: true },
  },
  more: () => [
    ...knob(
      [
        [0, 1.35],
        [0.03, 1.36],
        [0.055, 1.4],
        [0.04, 1.44],
        [0, 1.45],
      ],
      GLASS.gold,
    ),
    // Its spout to one side, and its handle to the other
    ...bar(
      [
        [0.34, 0.96, 0],
        [0.47, 1.0, 0],
        [0.53, 1.12, 0],
        [0.6, 1.24, 0],
      ],
      ...([0.05, GLASS.lilac] as const),
    ),
    ...bar(
      [
        [-0.36, 1.16, 0],
        [-0.52, 1.2, 0],
        [-0.58, 1.07, 0],
        [-0.5, 0.94, 0],
        [-0.36, 0.93, 0],
      ],
      ...([0.028, GLASS.gold] as const),
    ),
  ],
  ...{ tunic: GLASS.bronze, sleeve: GLASS.bronze },
  ...{ legs: GLASS.plum, boots: GLASS.leather },
})

/** Whoever plays, in turn. */
export const makeGlassPlayers = () => [bellhop(), server()].map(makePerson)

const FOLK = {
  ...{ mother: lampshade, son: saucepan, mechanic: boiler, cook: teapot },
}
const made = new Map<keyof typeof FOLK, BufferGeometry>()
/** Who lives in the diner, each made once. */
export const glassFolk = (who: keyof typeof FOLK): BufferGeometry => {
  const shape = made.get(who) ?? makePerson(FOLK[who]())
  made.set(who, shape)
  return shape
}
