import type { BufferGeometry } from "three"
import {
  allTrayIds,
  PAN as PAN_ID,
  traysLeft,
  type Vessel,
} from "@/src/sim/cooking"
import type { Cooked, Course, Filling, GameState } from "@/src/sim/state"
import { randomFrom } from "@/src/sim/random"
import { areaOf } from "./areas"
import {
  basketShape,
  cartonShape,
  drawSome,
  dropsOn,
  eggsInCarton,
  foamOn,
  slicesInBasket,
} from "./dishes"
import { lump } from "./bodies"
import type { Frame } from "./frame"
import { BURNT_EGGS, stillEggs } from "./friedEggs"
import { createFryingView } from "./frying"
import { createSlipsView } from "./orderSlips"
import { glassOfJuice, stackOfPancakes } from "./meals"
import { hasOnMenu } from "@/src/sim/menu"
import { bowlOfSoup, burntSoup, potShape } from "./soup"
import { breadShape, fillingShape } from "./sandwiches"
import { rawBacon, stillBacon } from "./bacon"
import { burntPancake } from "./griddle"
import { createMenuView } from "./menuView"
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
import { slice, TOAST } from "./toast"

/*
 * The kitchen: its cupboards along the back wall, with a toaster and a cooker, what is
 * being made on them, the trays for it, a sink to wash those up with a rack beside it, and a trash can.
 * What is made shows by itself how far it is: see frying.ts.
 */

/** How high the worktop is. */
export const COUNTER = 0.82
const PAINT = { body: 0x8fae9a, door: 0xa3c0ad, top: 0xe8dcc0, foot: 0x3a3a34 }
const CHROME = 0xc9cdd0
const ENAMEL = 0xf1ede2
/** Pale blue, for eggs to be seen on it. */
const CHINA = 0xa9c6d8

/** What each looks like, once it is off or while it is on. */
const WHITE = { raw: 0xdfe4d6, good: 0xfdfcf5, burnt: 0x3a2c22 } as const
const YOLK = { raw: 0xf0b83a, good: 0xf5a81c, burnt: 0x1f1612 } as const
const CHEESE = 0xf2c230
type How = Cooked | "raw"

/** How far the front of a cupboard is from the north of its area. */
const DEEP = 0.74
/** The middle of what stands on one. */
const middleOn = ({ x, z, width }: Area) => ({ x: x + width / 2, z: z + 0.38 })

/** A painted cupboard with two doors and a worktop. */
export const cupboard = ({ x, z, width }: Area): BufferGeometry[] => {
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

/** How far from its middle the bread and the eggs stand. */
const BESIDE = 0.51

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
    // Its lever
    block(
      { x: x + width / 2, z: z - 0.03, width: 0.04, depth: 0.06 },
      ...([COUNTER + 0.16, 0.03, IRON, 0.008] as const),
    ),
    // What it is made of, on both sides
    basketShape().translate(x - BESIDE, COUNTER, z),
    cartonShape().translate(x + BESIDE, COUNTER, z),
  ]
}

/** How far the pan reaches, and how high it is on the cooker. */
const PAN = { radius: 0.35, up: COUNTER + 0.085, floor: 0.012 }

/** What each pan is made of, for one to tell them apart in hand too. */
const PANS = {
  pan: { iron: 0x545a62, handle: 0x5a3220 },
  skillet: { iron: 0x343c46, handle: 0xb5443a },
} as const

/** The pan, or skillet, around the middle of its underside, with its handle to the front. */
export const panShape = (which: keyof typeof PANS = "pan"): BufferGeometry => {
  const { iron, handle } = PANS[which]
  const { radius } = PAN
  const side: Corner[] = [
    [0, 0],
    [0.84 * radius, 0],
    [radius, 0.06],
    [radius - 0.015, 0.06],
    [0.82 * radius, PAN.floor],
    [0, PAN.floor],
  ]
  return join([
    spindle({ x: 0, z: 0 }, side, ...([iron, 26] as const)),
    block(
      { x: -0.025, z: radius - 0.01, width: 0.05, depth: 0.24 },
      ...([0.035, 0.03, handle, 0.012] as const),
    ),
  ])
}

/** An iron range, with an oven under where the pan stands. */
export const cooker = (area: Area): BufferGeometry[] => {
  const { x, z, width } = area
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
    spindle(
      middleOn(area),
      [
        [0.24, COUNTER + 0.02],
        [0.24, PAN.up],
        [0, PAN.up],
      ],
      ...([0x4a4f55, 20] as const),
    ),
  ]
}

const SINK = { width: 0.8, depth: 0.56, rim: 0.05 }
/** The water in it, and how high that is. */
const WATER = {
  ...{ width: SINK.width - 2 * SINK.rim, depth: SINK.depth - 2 * SINK.rim },
  up: COUNTER + 0.055,
}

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
          ...{ x: rim.x + SINK.rim, z: rim.z + SINK.rim },
          ...{ width: WATER.width, depth: WATER.depth },
        },
        ...([WATER.up - 0.01, 0.01, 0x7fb0c4, 0] as const),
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

/** Where trays stand ready, bare as it is but for a brass rail along its back. */
export const pass = (area: Area): BufferGeometry[] => {
  const { x, z, width } = area
  const rail = { x: x + 0.05, z: z + 0.1, width: width - 0.1, depth: 0.025 }
  return [
    ...cupboard(area),
    polished(block(rail, COUNTER + 0.05, 0.025, 0xc79a4a, 0.008)),
    ...[rail.x, x + width / 2 - 0.0125, x + width - 0.075].map((from) =>
      polished(
        block(
          { ...rail, x: from, width: 0.025 },
          ...([COUNTER, 0.06, 0xc79a4a, 0.005] as const),
        ),
      ),
    ),
  ]
}

/** What the chef chops on, on a cupboard. */
export const board = (area: Area): BufferGeometry[] => [
  ...cupboard(area),
  ...choppingBoard({ x: area.x + area.width / 2, z: area.z + 0.42 }),
]

/** How large it is. */
const BOARD = { width: 0.56, depth: 0.4 }
const HERBS = [0x3f8a3a, 0x58a548, 0x2f7434]

/** A board on it, with parsley that is being chopped, and an onion. */
const choppingBoard = ({ x, z }: Readonly<{ x: number; z: number }>) => {
  const { width, depth } = BOARD
  const random = randomFrom(11)
  return [
    varnished(
      block(
        { x: x - width / 2, z: z - depth / 2, width, depth },
        ...([COUNTER, 0.025, 0xd9a766, 0.01] as const),
      ),
    ),
    ...Array.from({ length: 22 }, (_, i) =>
      lump(
        [
          x - 0.02 + 0.2 * (random() - 0.5),
          COUNTER + 0.032,
          z + 0.2 * (random() - 0.5),
        ],
        [0.022, 0.012, 0.018],
        HERBS[i % HERBS.length],
        { turn: 3 * random(), sides: 5, rings: 3 },
      ),
    ),
    ball({ x: x + 0.19, z: z - 0.1 }, COUNTER + 0.07, 0.055, 0xe2b0c4),
  ]
}

/** How high somebody sits on the stool. */
export const STOOL = 0.46

/** Of wood, round, on three legs. */
export const stool = (area: Area): BufferGeometry[] => {
  const middle = { x: area.x + area.width / 2, z: area.z + area.depth / 2 }
  return [
    ...[0, 1, 2].map((i) => {
      const turn = (i / 3) * 2 * Math.PI + 0.5
      const [across, along] = [Math.sin(turn), Math.cos(turn)]
      return varnished(
        block(
          {
            ...{ x: middle.x + 0.17 * across - 0.025 },
            ...{ z: middle.z + 0.17 * along - 0.025 },
            ...{ width: 0.05, depth: 0.05 },
          },
          ...([0, STOOL - 0.04, 0x8a5a2a, 0.01] as const),
        ),
      )
    }),
    varnished(
      spindle(
        middle,
        [
          [0.24, STOOL - 0.05],
          [0.26, STOOL - 0.02],
          [0.24, STOOL],
          [0, STOOL],
        ],
        ...([0xc08a4a, 20] as const),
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
    // Its underside is what is seen of it, as it is up.
    [0, 0],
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

const SANDWICH_AT = [0.09, PLATE + 0.012, 0.03] as const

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
    juice: () => join(glassOfJuice({ x: -0.33, z: -0.16 }, 0.02)),
    pancakes: (how) =>
      join(stackOfPancakes({ x: -0.02, z: 0 }, PLATE + 0.014, how)),
    // Across the front of the plate, clear of the toast and the eggs
    bacon: (how) =>
      stillBacon(2, 0.72, { done: 1, burns: how === "burnt" ? 1 : 0 })
        .rotateY(0.25)
        .translate(0.02, PLATE + 0.03, 0.09),
    // Beside where soup stands, and without what is in it
    sandwich: () => breadShape().translate(...SANDWICH_AT),
    soup: (how) => join(bowlOfSoup({ x: -0.15, z: 0.03 }, PLATE + 0.012, how)),
    eggs: (how) => join(friedEgg({ x: 0.03, z: -0.01 }, PLATE + 0.014, how)),
  }

/** Each thing in the sandwich on a tray. */
export const inSandwich = (filling: Filling): BufferGeometry =>
  fillingShape(filling).translate(...SANDWICH_AT)

/** Burnt eggs in the pan, while that isn't on the cooker. */
export const burntInPan = (): BufferGeometry =>
  stillEggs(BURNT_EGGS).translate(0, PAN.floor, 0)

/** Each that can be carried, without anything in it, and what burns there. */
export const VESSEL_SHAPES: Readonly<
  Record<Vessel, Readonly<Record<"empty" | "burnt", () => BufferGeometry>>>
> = {
  pan: { empty: panShape, burnt: burntInPan },
  skillet: {
    empty: () => panShape("skillet"),
    burnt: () => burntPancake().translate(0, PAN.floor, 0),
  },
  pot: { empty: potShape, burnt: burntSoup },
}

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
      [-0.18, 0.07],
      [-0.15, 0.1],
      [-0.2, -0.02],
      [0.06, -0.06],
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

/** How each dish in the sink lies on the ones before. */
/** How far trays on the rack are from each other: near, for all to fit that there can be. */
const RACKED = 0.075
const PILED = [
  { turn: 0.05, right: 0.01, tilt: 0.05 },
  { turn: -0.09, right: -0.02, tilt: -0.04 },
  { turn: 0.07, right: 0.015, tilt: 0.05 },
]

/** What is being made in the kitchen, the pan, and the trays on their shelf and beside the sink. */
export const createKitchenView = (
  stage: Stage,
): Readonly<{
  show: (frame: Frame, shown: readonly string[], isCalm: boolean) => void
  dispose: () => void
}> => {
  const { world, config, roomOf, materialOf, meshOf } = stage
  const { kitchen } = world
  if (kitchen === undefined) return { show: () => {}, dispose: () => {} }
  const own = materialOf(kitchen)
  const { furniture } = world.rooms[kitchen]
  const { group } = roomOf(kitchen)
  const add = (shape: BufferGeometry, name: string) => {
    const mesh = meshOf(shape, name, own)
    mesh.visible = false
    group.add(mesh)
    return mesh
  }
  const range = furniture.find(
    ({ kind }) => kind === config.recipes.eggs.madeOn,
  )
  const pan = add(panShape(), "pan on the cooker")
  if (range) {
    const { x, z } = middleOn(areaOf(range, config))
    pan.position.set(x, PAN.up, z)
  }
  const grill = furniture.find(
    ({ kind }) => kind === config.recipes.toast.madeOn,
  )
  const rasher = add(rawBacon(), "raw bacon")
  if (range) {
    const { x, z } = middleOn(areaOf(range, config))
    rasher.position.set(x - 0.44, COUNTER + 0.02, z - 0.1)
  }
  const frying =
    range && grill
      ? createFryingView(stage, kitchen, {
          toast: {
            ...middleOn(areaOf(grill, config)),
            y: COUNTER + TOASTER.height,
          },
          eggs: {
            ...middleOn(areaOf(range, config)),
            y: PAN.up + PAN.floor,
          },
        })
      : null
  const shelf = furniture.find(({ kind }) => kind === "trays")
  const trays = Array.from({ length: allTrayIds(config).length }, (_, i) => {
    if (!shelf) return []
    const { x, z } = middleOn(areaOf(shelf, config))
    const mesh = add(trayShape(), `tray ${i + 1} on its shelf`)
    mesh.position.set(x, COUNTER + 0.07 * i, z)
    return [mesh]
  }).flat()
  const basin = furniture.find(({ kind }) => kind === "sink")
  const inSink = Array.from({ length: allTrayIds(config).length }, (_, i) => {
    if (!basin) return []
    const { x, z } = middleOn(areaOf(basin, config))
    const name = `tray ${i + 1} in the sink`
    const mesh = add(join([trayShape(), leftOnTray()]), name)
    // On top of each other, not quite straight, the lowest of them half under water
    const { turn, right, tilt } = PILED[i % PILED.length]
    mesh.position.set(x + right, WATER.up - 0.02 + 0.055 * i, z)
    mesh.rotation.set(tilt, turn, -tilt)
    mesh.scale.setScalar(0.72)
    return [mesh]
  }).flat()
  const foam = foamOn(WATER, allTrayIds(config).length)
  const suds = add(foam.shape, "foam on the water")
  if (basin) {
    const { x, z } = middleOn(areaOf(basin, config))
    suds.position.set(x, WATER.up, z)
  }
  const [bread, eggs] = [slicesInBasket(), eggsInCarton()]
  const food = [
    { course: "toast", all: bread, x: -BESIDE, name: "slices of bread" },
    { course: "eggs", all: eggs, x: BESIDE, name: "eggs in their carton" },
  ] as const
  const stores = food.map(({ course, all, x: off, name }) => {
    const mesh = add(all.shape, name)
    if (grill) {
      const { x, z } = middleOn(areaOf(grill, config))
      mesh.position.set(x + off, COUNTER, z)
    }
    return { course, all, mesh }
  })
  const drainer = furniture.find(({ kind }) => kind === "rack")
  const onRack = Array.from({ length: allTrayIds(config).length }, (_, i) => {
    if (!drainer) return []
    const { x, z } = middleOn(areaOf(drainer, config))
    const mesh = add(
      join([trayShape(), dropsOn(TRAY, PLATE + 0.02)]),
      `tray ${i + 1} on the rack`,
    )
    // Each on its long side, leaning far back, not to hide the slips on the wall
    mesh.position.set(x, COUNTER + 0.27, z - 0.13 + RACKED * i)
    mesh.rotation.set(0.85, 0, 0)
    return [mesh]
  }).flat()
  const showSlips = createSlipsView(stage, kitchen)
  const menu = createMenuView(stage, kitchen, {
    skillet: panShape("skillet"),
    floor: PAN.floor,
  })
  const showThings = (state: GameState) => {
    rasher.visible = hasOnMenu(state.kitchen ?? {}, "fullBreakfast")
    pan.visible = range !== undefined && !Object.hasOwn(state.trays, PAN_ID)
    const left = traysLeft(state, config)
    trays.forEach((mesh, i) => {
      mesh.visible = i < left
    })
    const toWash = state.kitchen?.sink ?? 0
    inSink.forEach((mesh, i) => {
      mesh.visible = i < toWash
    })
    suds.visible = toWash > 0
    drawSome(foam, toWash)
    const { left: rest } = state.kitchen ?? {}
    for (const { course, all, mesh } of stores) {
      const count = rest?.[course] ?? all.most
      mesh.visible = grill !== undefined && count > 0
      drawSome(all, count)
    }
    const washed = state.kitchen?.rack ?? 0
    onRack.forEach((mesh, i) => {
      mesh.visible = i < washed
    })
  }
  return {
    show(frame, shown, isCalm) {
      if (!shown.includes(kitchen)) return
      showThings(frame.current)
      menu.show(frame, isCalm)
      showSlips(frame.current)
      frying?.show(frame, shown, isCalm)
    },
    dispose() {
      frying?.dispose()
      menu.dispose()
    },
  }
}
