import type { BufferGeometry } from "three"
import { cookedOn, MADE_ON, PAN as PAN_ID, traysLeft } from "@/src/sim/cooking"
import type { Cooked, Course, GameState } from "@/src/sim/state"
import { randomFrom } from "@/src/sim/random"
import { areaOf } from "./areas"
import { RUG_HEIGHT } from "./rugs"
import {
  ball,
  block,
  glazed,
  IRON,
  join,
  polished,
  spindle,
  varnished,
  type Area,
  type Corner,
} from "./shapes"
import type { Stage } from "./stage"

/*
 * The kitchen: its cupboards along the back wall, with a toaster and a cooker, what is
 * being made on them, the trays for it, a sink to wash those up with a rack beside it, and a trash can. Each of the two has a lamp that says how far that is:
 * amber while it is on, green once it is done, and red once it burns.
 */

/** How high the worktop is. */
export const COUNTER = 0.82
const PAINT = { body: 0x8fae9a, door: 0xa3c0ad, top: 0xe8dcc0, foot: 0x3a3a34 }
const CHROME = 0xc9cdd0
const ENAMEL = 0xf1ede2
/** Pale blue, for eggs to be seen on it. */
const CHINA = 0xa9c6d8

/** What each looks like, once it is off or while it is on. */
const TOAST = { raw: 0xf0dcb0, good: 0xc98a3f, burnt: 0x2a1d17 } as const
const WHITE = { raw: 0xdfe4d6, good: 0xfdfcf5, burnt: 0x3a2c22 } as const
const YOLK = { raw: 0xf0b83a, good: 0xf5a81c, burnt: 0x1f1612 } as const
const CHEESE = 0xf2c230
type How = Cooked | "raw"

/** How far the front of a cupboard is from the north of its area. */
const DEEP = 0.74
/** The middle of what stands on one. */
const middleOn = ({ x, z, width }: Area) => ({ x: x + width / 2, z: z + 0.38 })

/** A painted cupboard with two doors and a worktop. */
const cupboard = ({ x, z, width }: Area): BufferGeometry[] => {
  const north = z + 0.02
  const door = width / 2 - 0.06
  return [
    block(
      { x: x + 0.04, z: north, width: width - 0.08, depth: DEEP - 0.08 },
      ...([0, 0.08, PAINT.foot, 0] as const),
    ),
    glazed(
      block(
        { x: x + 0.01, z: north, width: width - 0.02, depth: DEEP - 0.04 },
        ...([0.08, COUNTER - 0.13, PAINT.body, 0.01] as const),
      ),
    ),
    ...[x + 0.04, x + width / 2 + 0.02].flatMap((from, i) => [
      glazed(
        block(
          { x: from, z: z + DEEP - 0.03, width: door, depth: 0.03 },
          ...([0.13, COUNTER - 0.24, PAINT.door, 0.012] as const),
        ),
      ),
      polished(
        ball(
          { x: i === 0 ? from + door - 0.06 : from + 0.06, z: z + DEEP + 0.02 },
          ...([0.5, 0.022, CHROME] as const),
        ),
      ),
    ]),
    glazed(
      block(
        { x, z: north, width, depth: DEEP },
        ...([COUNTER - 0.05, 0.05, PAINT.top, 0.015] as const),
      ),
    ),
  ]
}

/** With a rail along its back for trays to lean on. */
export const trayShelf = (area: Area): BufferGeometry[] => [
  ...cupboard(area),
  varnished(
    block(
      {
        x: area.x + 0.1,
        z: area.z + 0.05,
        width: area.width - 0.2,
        depth: 0.03,
      },
      ...([COUNTER, 0.3, 0x8f4d35, 0.01] as const),
    ),
  ),
]

const TOASTER = { width: 0.44, depth: 0.26, height: 0.24 }

/** On a cupboard: rounded and shiny, with a slot for each of two slices. */
export const toaster = (area: Area): BufferGeometry[] => {
  const { x, z } = middleOn(area)
  const { width, depth, height } = TOASTER
  const box = { x: x - width / 2, z: z - depth / 2, width, depth }
  return [
    ...cupboard(area),
    polished(block(box, COUNTER + 0.02, height, CHROME, 0.06)),
    ...[-0.06, 0.06].map((off) =>
      block(
        { x: x - 0.15, z: z + off - 0.02, width: 0.3, depth: 0.04 },
        ...([COUNTER + height + 0.018, 0.006, IRON, 0] as const),
      ),
    ),
    // Its lever, and a loaf beside it
    block(
      { x: x + width / 2, z: z - 0.03, width: 0.04, depth: 0.06 },
      ...([COUNTER + 0.16, 0.03, IRON, 0.008] as const),
    ),
    block(
      { x: area.x + 0.1, z: area.z + 0.2, width: 0.32, depth: 0.2 },
      ...([COUNTER, 0.16, 0xa9713a, 0.06] as const),
    ),
  ]
}

/** How far the pan reaches, and how high it is on the cooker. */
const PAN = { radius: 0.3, up: COUNTER + 0.085 }

/** The pan, around the middle of its underside, with its handle to the front. */
export const panShape = (): BufferGeometry => {
  const { radius } = PAN
  const side: Corner[] = [
    [0, 0],
    [0.84 * radius, 0],
    [radius, 0.06],
    [radius - 0.015, 0.06],
    [0.8 * radius, 0.012],
    [0, 0.012],
  ]
  return join([
    spindle({ x: 0, z: 0 }, side, ...([0x3b3f45, 26] as const)),
    block(
      { x: -0.025, z: radius - 0.01, width: 0.05, depth: 0.24 },
      ...([0.035, 0.03, 0x5a3220, 0.012] as const),
    ),
  ])
}

/** An iron range, with an oven under where the pan stands. */
export const cooker = (area: Area): BufferGeometry[] => {
  const { x, z, width } = area
  const pan = middleOn(area)
  return [
    glazed(
      block(
        { x: x + 0.02, z: z + 0.02, width: width - 0.04, depth: DEEP - 0.04 },
        ...([0.06, COUNTER - 0.08, ENAMEL, 0.02] as const),
      ),
    ),
    block(
      { x: x + 0.05, z: z + 0.05, width: width - 0.1, depth: DEEP - 0.12 },
      ...([0, 0.07, PAINT.foot, 0] as const),
    ),
    // The door of the oven, with its bar
    block(
      { x: x + 0.14, z: z + DEEP - 0.03, width: width - 0.28, depth: 0.03 },
      ...([0.2, 0.36, IRON, 0.02] as const),
    ),
    polished(
      block(
        { x: x + 0.2, z: z + DEEP + 0.01, width: width - 0.4, depth: 0.03 },
        ...([0.6, 0.03, CHROME, 0.012] as const),
      ),
    ),
    block(
      { x, z: z + 0.02, width, depth: DEEP - 0.02 },
      ...([COUNTER - 0.03, 0.05, IRON, 0.015] as const),
    ),
    ...[-0.28 * width, 0, 0.28 * width].map((off) =>
      spindle(
        { x: pan.x + off, z: pan.z },
        [
          [0.17, COUNTER + 0.02],
          [0.17, PAN.up],
          [0, PAN.up],
        ],
        ...([0x4a4f55, 16] as const),
      ),
    ),
  ]
}

const SINK = { width: 0.76, depth: 0.46 }

/** A basin let into the worktop, with a tap behind it. */
export const sink = (area: Area): BufferGeometry[] => {
  const { x, z } = middleOn(area)
  const { width, depth } = SINK
  const rim = { x: x - width / 2, z: z - depth / 2, width, depth }
  const spout = { x, z: area.z + 0.12 }
  return [
    ...cupboard(area),
    glazed(block(rim, ...([COUNTER, 0.05, ENAMEL, 0.02] as const))),
    // The water in it
    glazed(
      block(
        {
          ...{ x: rim.x + 0.05, z: rim.z + 0.05 },
          ...{ width: width - 0.1, depth: depth - 0.1 },
        },
        ...([COUNTER + 0.045, 0.01, 0x8fb8c8, 0] as const),
      ),
    ),
    polished(
      spindle(
        spout,
        [
          [0.03, COUNTER],
          [0.02, COUNTER + 0.03],
          [0.02, COUNTER + 0.26],
          [0, COUNTER + 0.27],
        ],
        ...([CHROME, 12] as const),
      ),
    ),
    polished(
      block(
        { x: x - 0.02, z: spout.z, width: 0.04, depth: 0.22 },
        ...([COUNTER + 0.24, 0.035, CHROME, 0.012] as const),
      ),
    ),
  ]
}

/** Of wood on a cupboard, with a rail for each tray to stand behind. */
export const rack = (area: Area): BufferGeometry[] => {
  const { x, z } = middleOn(area)
  const wood = 0xc79a63
  const [width, depth] = [0.84, 0.56]
  const [west, north] = [x - width / 2, z - depth / 2]
  return [
    ...cupboard(area),
    ...[west, x + width / 2 - 0.04].map((from) =>
      varnished(
        block(
          { x: from, z: north, width: 0.04, depth },
          ...([COUNTER, 0.07, wood, 0.01] as const),
        ),
      ),
    ),
    ...Array.from({ length: 4 }, (_, i) =>
      varnished(
        block(
          {
            ...{ x: west, z: north + (i * (depth - 0.03)) / 3 },
            ...{ width, depth: 0.03 },
          },
          ...([COUNTER + 0.06, 0.03, wood, 0.01] as const),
        ),
      ),
    ),
  ]
}

/** How big the trash can is, from its middle and up to its rim. */
const TRASH = { radius: 0.3, height: 0.62 }

/** Of steel, with a pedal at the front, and its lid up for all to see what it is. */
export const trash = (area: Area): BufferGeometry[] => {
  const middle = { x: area.x + area.width / 2, z: area.z + area.depth / 2 }
  const { radius, height } = TRASH
  const side: Corner[] = [
    [0.92 * radius, 0.05],
    [radius, height - 0.03],
    [radius + 0.02, height],
    [radius - 0.03, height],
    [radius - 0.05, height - 0.1],
    [0, height - 0.1],
  ]
  const lid: Corner[] = [
    [radius, 0],
    [radius, 0.03],
    [0.6 * radius, 0.07],
    [0, 0.08],
  ]
  return [
    spindle(
      middle,
      [
        [radius, 0],
        [radius, 0.05],
        [0, 0.05],
      ],
      ...([IRON, 24] as const),
    ),
    polished(spindle(middle, side, ...([CHROME, 24] as const))),
    // The dark inside
    spindle(
      middle,
      [
        [radius - 0.045, height - 0.09],
        [0, height - 0.09],
      ],
      ...([0x23211f, 24] as const),
    ),
    polished(spindle({ x: 0, z: radius }, lid, ...([CHROME, 24] as const)))
      .rotateX(-1.25)
      .translate(middle.x, height, middle.z - radius),
    block(
      {
        ...{ x: middle.x - 0.06, z: middle.z + radius - 0.03 },
        ...{ width: 0.12, depth: 0.1 },
      },
      ...([0.03, 0.025, IRON, 0.008] as const),
    ),
  ]
}

/** Two slices, each on a side of its own, lying or standing. */
const slice = (color: number) =>
  block(
    { x: -0.085, z: -0.018, width: 0.17, depth: 0.036 },
    ...([0, 0.17, color, 0.012] as const),
  )

const friedEgg = (spot: { x: number; z: number }, up: number, how: How) => [
  spindle(
    spot,
    [
      [0.1, up],
      [0.085, up + 0.014],
      [0, up + 0.016],
    ],
    ...([WHITE[how], 11] as const),
  ),
  ball(spot, up + 0.018, 0.036, YOLK[how], 0.6),
]

/** What is in the toaster or the pan of a piece of the kitchen. */
const beingMade: Readonly<
  Record<Course, (area: Area, how: How) => BufferGeometry[]>
> = {
  toast: (area, how) => {
    const { x, z } = middleOn(area)
    // It pops up as it is done.
    const up = COUNTER + TOASTER.height - (how === "raw" ? 0.12 : 0.05)
    return [-0.06, 0.06].map((off) =>
      slice(TOAST[how]).translate(x, up, z + off),
    )
  },
  eggs: (area, how) => {
    const { x, z } = middleOn(area)
    return [
      ...friedEgg({ x: x - 0.08, z: z - 0.03 }, PAN.up + 0.012, how),
      ...friedEgg({ x: x + 0.08, z: z + 0.05 }, PAN.up + 0.014, how),
    ]
  },
}

/** Smoke over what has burnt: a few puffs, one over another. */
const smoke = (area: Area) => {
  const { x, z } = middleOn(area)
  return [0, 1, 2, 3].map((i) =>
    ball(
      { x: x + 0.05 * Math.sin(2.1 * i), z: z + 0.03 * Math.cos(3 * i) },
      ...([COUNTER + 0.45 + 0.15 * i, 0.06 + 0.02 * i, 0x6b6460] as const),
    ),
  )
}

const LAMPS = { raw: 0xffb020, good: 0x4fe06a, burnt: 0xff3b28 } as const
const lamp = ({ x, z, width }: Area, how: How) =>
  polished(
    ball(
      { x: x + width - 0.14, z: z + DEEP - 0.08 },
      ...([COUNTER + 0.05, 0.06, LAMPS[how]] as const),
    ),
  )

const HOWS: readonly How[] = ["raw", "good", "burnt"]

/*
 * A tray, and what is on it, each around the middle of the underside of the tray.
 */

const TRAY = { width: 0.86, depth: 0.56, edge: 0.03 }
const PLATE = 0.024

export const trayShape = (): BufferGeometry => {
  const { width, depth, edge } = TRAY
  const [west, north] = [-width / 2, -depth / 2]
  const wood = (area: Area, height: number, color: number) =>
    varnished(block(area, 0, height, color, 0))
  return join([
    wood({ x: west, z: north, width, depth }, 0.02, 0x3f78b0),
    ...[north, -north - edge].map((z) =>
      wood({ x: west, z, width, depth: edge }, 0.06, 0xfaf0d6),
    ),
    ...[west, -west - edge].map((x) =>
      wood({ x, z: north, width: edge, depth }, 0.06, 0xfaf0d6),
    ),
    // One plate for both, and a napkin
    glazed(
      spindle(
        { x: -0.06, z: 0 },
        [
          [0.12, PLATE],
          [0.225, PLATE + 0.022],
          [0.225, PLATE + 0.03],
          [0.13, PLATE + 0.012],
          [0, PLATE + 0.012],
        ],
        ...([CHINA, 24] as const),
      ),
    ),
    block(
      { x: 0.22, z: -0.13, width: 0.12, depth: 0.26 },
      ...([PLATE, 0.012, 0xc85a54, 0] as const),
    ),
  ])
}

/** What lies on the plate, good or burnt. */
export const onTray: Readonly<Record<Course, (how: Cooked) => BufferGeometry>> =
  {
    toast: (how) =>
      join(
        [0, 1].map((i) =>
          slice(TOAST[how])
            .rotateX(-Math.PI / 2)
            .rotateY(0.3 * i - 0.2)
            .translate(-0.15 + 0.02 * i, PLATE + 0.032 + 0.036 * i, 0.08),
        ),
      ),
    eggs: (how) => join(friedEgg({ x: 0.03, z: -0.01 }, PLATE + 0.014, how)),
  }

/** Burnt eggs in the pan, while that isn't on the cooker. */
export const burntInPan = (): BufferGeometry =>
  join([
    ...friedEgg({ x: -0.08, z: -0.03 }, 0.012, "burnt"),
    ...friedEgg({ x: 0.08, z: 0.05 }, 0.014, "burnt"),
  ])

/** What is left on a plate that somebody has eaten from: crumbs, and yolk. */
export const leftOnTray = (): BufferGeometry =>
  join([
    spindle(
      { x: -0.02, z: 0.02 },
      [
        [0.07, PLATE + 0.013],
        [0.05, PLATE + 0.018],
        [0, PLATE + 0.018],
      ],
      ...([YOLK.good, 7] as const),
    ),
    ...[
      [-0.16, 0.05],
      [-0.12, -0.08],
      [-0.02, -0.11],
      [0.05, 0.1],
    ].map(([x, z]) => ball({ x, z }, PLATE + 0.022, 0.014, 0x8a5a2a)),
  ])

/** What somebody has lost on their way back from the stores: bits of toast, and of cheese. */
export const crumbsShape = (): BufferGeometry => {
  const random = randomFrom(5)
  return join(
    Array.from({ length: 16 }, (_, i) => {
      const [way, out] = [random() * 2 * Math.PI, 0.05 + 0.24 * random()]
      const size = 0.022 + 0.024 * random()
      return ball(
        { x: out * Math.cos(way), z: 0.7 * out * Math.sin(way) },
        RUG_HEIGHT + size * 0.6,
        size,
        ...([i % 3 === 0 ? CHEESE : TOAST.good, 0.7] as const),
      )
    }),
  )
}

/** Over what is hot: a few pale wisps. */
export const steamShape = (): BufferGeometry =>
  join(
    [-0.14, 0, 0.1].flatMap((x, i) =>
      [0, 1, 2].map((up) =>
        ball(
          { x: x + 0.025 * Math.sin(2 * up + i), z: 0.02 * Math.cos(3 * i) },
          ...([0.17 + 0.075 * up + 0.02 * i, 0.028 - 0.006 * up] as const),
          ...([0xf7f3ea, 1.5] as const),
        ),
      ),
    ),
  )

/** What is being made in the kitchen, how far it is, and the trays on their shelf. */
export const createKitchenView = ({
  world,
  config,
  roomOf,
  materialOf,
  meshOf,
}: Stage): ((state: GameState) => void) => {
  const { kitchen } = world
  if (kitchen === undefined) return () => {}
  const own = materialOf(kitchen)
  const { furniture } = world.rooms[kitchen]
  const { group } = roomOf(kitchen)
  const add = (shapes: readonly BufferGeometry[], name: string) => {
    const mesh = meshOf(join(shapes), name, own)
    mesh.visible = false
    group.add(mesh)
    return mesh
  }
  const appliances = (Object.keys(MADE_ON) as Course[]).flatMap((course) => {
    const piece = furniture.find(({ kind }) => kind === MADE_ON[course])
    if (!piece) return []
    const area = areaOf(piece, config)
    return HOWS.map((how) => ({
      ...{ course, how },
      mesh: add(
        [
          ...beingMade[course](area, how),
          lamp(area, how),
          ...(how === "burnt" ? smoke(area) : []),
        ],
        `${course}: ${how}`,
      ),
    }))
  })
  const range = furniture.find(({ kind }) => kind === MADE_ON.eggs)
  const pan = add([panShape()], "pan on the cooker")
  if (range) {
    const { x, z } = middleOn(areaOf(range, config))
    pan.position.set(x, PAN.up, z)
  }
  const shelf = furniture.find(({ kind }) => kind === "trays")
  const trays = Array.from({ length: config.breakfast.trays }, (_, i) => {
    if (!shelf) return []
    const { x, z } = middleOn(areaOf(shelf, config))
    const mesh = add([trayShape()], `tray ${i + 1} on its shelf`)
    mesh.position.set(x, COUNTER + 0.07 * i, z)
    return [mesh]
  }).flat()
  const basin = furniture.find(({ kind }) => kind === "sink")
  const inSink = Array.from({ length: config.breakfast.trays }, (_, i) => {
    if (!basin) return []
    const { x, z } = middleOn(areaOf(basin, config))
    const name = `tray ${i + 1} in the sink`
    const mesh = add([trayShape(), leftOnTray()], name)
    // Each leans in it on one side
    mesh.position.set(x - 0.1 + 0.1 * i, COUNTER + 0.2, z + 0.02)
    mesh.rotation.set(0, 0, 1.1)
    mesh.scale.setScalar(0.7)
    return [mesh]
  }).flat()
  const drainer = furniture.find(({ kind }) => kind === "rack")
  const onRack = Array.from({ length: config.breakfast.trays }, (_, i) => {
    if (!drainer) return []
    const { x, z } = middleOn(areaOf(drainer, config))
    const mesh = add([trayShape()], `tray ${i + 1} on the rack`)
    // Each on its long side, leaning back
    mesh.position.set(x, COUNTER + 0.36, z - 0.2 + 0.18 * i)
    mesh.rotation.set(1.3, 0, 0)
    return [mesh]
  }).flat()
  return (state) => {
    for (const { course, how, mesh } of appliances)
      mesh.visible = cookedOn(state, course, config) === how
    pan.visible = range !== undefined && !Object.hasOwn(state.trays, PAN_ID)
    const left = traysLeft(state, config)
    trays.forEach((mesh, i) => {
      mesh.visible = i < left
    })
    const toWash = state.kitchen?.sink ?? 0
    inSink.forEach((mesh, i) => {
      mesh.visible = i < toWash
    })
    const washed = state.kitchen?.rack ?? 0
    onRack.forEach((mesh, i) => {
      mesh.visible = i < washed
    })
  }
}
