import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage } from "three"
import { ordersIn, type Order } from "@/src/sim/breakfast"
import { MINUTES_PER_DAY, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Dish, GameState } from "@/src/sim/state"
import { growthOf } from "@/src/sim/wings"
import type { World } from "@/src/sim/world"
import { areaOf } from "./areas"
import { FIGURES } from "./keys"
import { join, varnished, block, type Corner } from "./shapes"
import type { Stage } from "./stage"

/*
 * The slips of paper on the wall of the kitchen, over the counters: one for each breakfast
 * that is ordered, with the number of the room, a drawing of the dish and the time, what is
 * due first ahead. One that is late is red. They are as large as there is room for on the
 * wall, all of one size.
 */

type Slip = Readonly<{
  number: string
  what: Dish
  time: string
  isLate: boolean
  /** The middle of it, from the west of the room and up, in tiles, and its size. */
  x: number
  up: number
  width: number
  height: number
}>

/** How wide one gets at most, and how high: no more than so many times its width. */
const SLIP = { width: 0.86, high: 1.25 }
const GAP = 0.04
/** Where they hang: from above what stands on the counters up to the top of the wall, */
const WALL = { low: 1.06, high: 1.86 }
/** and so far from the end walls, where cobwebs are, and from the lamps beside the door. */
const CLEAR = { end: 0.52, lamp: 0.3 }

type Span = Readonly<{ from: number; to: number }>

/** The two parts of the back wall that they hang on, from the west of the room. */
const spansOf = ({ rooms, kitchen }: World, { unitsPerTile }: Config) => {
  const { x: west, floors, lamps } = rooms[kitchen!]
  const [floor] = floors
  const tiles = (x: number) => (x - west) / unitsPerTile
  const [left, right] = lamps
    .filter(({ facing }) => facing === "south")
    .map(({ x }) => tiles(x))
    .toSorted((one, other) => one - other)
  return [
    { from: tiles(floor.x) + CLEAR.end, to: left - CLEAR.lamp },
    {
      from: right + CLEAR.lamp,
      to: tiles(floor.x + floor.width) - CLEAR.end,
    },
  ] as const satisfies readonly Span[]
}

/** How wide slips can be at most for so many of them to fit in a row. */
const widthFor = (count: number, spans: readonly Span[]) => {
  const fits = (width: number) =>
    spans.reduce(
      (sum, { from, to }) =>
        sum + Math.floor((to - from + GAP + 1e-6) / (width + GAP)),
      0,
    )
  const widths = spans.flatMap(({ from, to }) =>
    Array.from({ length: count }, (_, i) => (to - from + GAP) / (i + 1) - GAP),
  )
  return Math.min(
    SLIP.width,
    Math.max(...widths.filter((width) => fits(width) >= count)),
  )
}

/** A part of a slip: its middle, to that of the slip, and its size. */
type Part = Readonly<{ x: number; up: number; wide: number; tall: number }>
type Layout = Readonly<{ number: Part; dish: Part; time: Part }>

/** The ways to divide a slip of a size, by which of them is easiest to read there. */
const LAYOUTS: readonly ((width: number, height: number) => Layout)[] = [
  // The number and the dish over the time
  (width, height) => ({
    number: {
      ...{ x: -0.23 * width, up: 0.22 * height },
      ...{ wide: 0.42 * width, tall: 0.42 * height },
    },
    dish: {
      ...{ x: 0.22 * width, up: 0.21 * height },
      ...{ wide: 0.48 * width, tall: 0.48 * height },
    },
    time: {
      ...{ x: 0, up: -0.26 * height },
      ...{ wide: 0.9 * width, tall: 0.36 * height },
    },
  }),
  // All three over each other, on a tall one
  (width, height) => ({
    number: {
      ...{ x: 0, up: 0.31 * height },
      ...{ wide: 0.9 * width, tall: 0.27 * height },
    },
    dish: {
      ...{ x: 0, up: 0 },
      ...{ wide: 0.8 * width, tall: 0.3 * height },
    },
    time: {
      ...{ x: 0, up: -0.31 * height },
      ...{ wide: 0.92 * width, tall: 0.27 * height },
    },
  }),
  // The dish beside the other two, on a wide one
  (width, height) => ({
    number: {
      ...{ x: 0.18 * width, up: 0.24 * height },
      ...{ wide: 0.56 * width, tall: 0.4 * height },
    },
    dish: {
      ...{ x: -0.31 * width, up: 0 },
      ...{ wide: 0.34 * width, tall: 0.8 * height },
    },
    time: {
      ...{ x: 0.18 * width, up: -0.24 * height },
      ...{ wide: 0.56 * width, tall: 0.4 * height },
    },
  }),
]

/** How well a slip can be read: by the figures of the time, and the drawing. */
const clearness = ({ number, dish, time }: Layout) =>
  Math.min(
    time.wide / 3.4,
    ...([0.8 * time.tall, 0.8 * number.tall] as const),
    ...([0.6 * dish.wide, 0.6 * dish.tall] as const),
  )

const layoutFor = (width: number, height: number) =>
  LAYOUTS.map((layout) => layout(width, height)).reduce((best, layout) =>
    clearness(layout) > clearness(best) ? layout : best,
  )

/** The middle and the size of each of so many, in as many rows as can best be read. */
const placesFor = (count: number, spans: readonly Span[]) => {
  const ways = [1, 2, 3, 4, 5, 6].map((rows) => {
    const width = widthFor(Math.ceil(count / rows), spans)
    const high = (WALL.high - WALL.low - (rows - 1) * GAP) / rows
    const height = Math.min(high, SLIP.high * width)
    return { width, height, clear: clearness(layoutFor(width, height)) }
  })
  const { width, height } = ways.reduce((best, way) =>
    way.clear > best.clear ? way : best,
  )
  const row = spans.flatMap(({ from, to }) =>
    Array.from(
      { length: Math.floor((to - from + GAP + 1e-6) / (width + GAP)) },
      (_, i) => from + width / 2 + i * (width + GAP),
    ),
  )
  return Array.from({ length: count }, (_, i) => ({
    x: row[i % row.length],
    up: WALL.high - height / 2 - Math.floor(i / row.length) * (height + GAP),
    ...{ width, height },
  }))
}

const timeOfDay = (minutes: number) => {
  const today = minutes % MINUTES_PER_DAY
  return `${Math.floor(today / 60)}:${String(today % 60).padStart(2, "0")}`
}

/** All that hang there now, what is due first ahead. */
export const slipsOf = (
  world: World,
  state: Pick<GameState, "guests" | "step" | "playFrom">,
  config: Config,
): readonly Slip[] => {
  const orders = ordersIn(state)
  if (orders.length === 0) return []
  const now = timeOf(state, config)
  const places = placesFor(orders.length, spansOf(world, config))
  return orders.map(({ room, what, by }: Order, i) => ({
    number: world.guestRooms[room].keySlot.label,
    ...{ what, time: timeOfDay(by), isLate: now > by },
    ...places[i],
  }))
}

const PAPER = { fresh: 0xfdf4da, late: 0xd63a2a }
const INK = { fresh: 0x2a211c, late: 0xfff4dc }
const DRAWN = {
  crust: 0x8a4f1d,
  bread: 0xe0a04a,
  white: 0xfffefa,
  rim: 0x6f7f86,
  yolk: 0xf59a0c,
}

/** Something flat to draw with, in three corners each, and how far out from the paper. */
type Drawn = Readonly<{
  corners: readonly Corner[]
  color: number
  out: number
}>

const rectangle = ([x, y]: Corner, width: number, height: number): Corner[] => {
  const [west, east] = [x - width / 2, x + width / 2]
  const [low, high] = [y - height / 2, y + height / 2]
  return [
    [west, low],
    [east, low],
    [east, high],
    [west, low],
    [east, high],
    [west, high],
  ]
}

const SIDES = 14
const disc = ([x, y]: Corner, wide: number, high: number): Corner[] =>
  Array.from({ length: SIDES }, (_, i) => {
    const at = (turn: number): Corner => [
      x + wide * Math.cos((2 * Math.PI * turn) / SIDES),
      y + high * Math.sin((2 * Math.PI * turn) / SIDES),
    ]
    return [[x, y] as Corner, at(i), at(i + 1)]
  }).flat()

/** A stroke of a pen that is this wide. */
const stroke = (from: Corner, to: Corner, thick: number): Corner[] => {
  const [right, up] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(right, up)
  const [along, across] = [
    [(right / long) * thick * 0.4, (up / long) * thick * 0.4],
    [((-up / long) * thick) / 2, ((right / long) * thick) / 2],
  ]
  const corner = ([x, y]: Corner, way: number, side: number): Corner => [
    x + way * along[0] + side * across[0],
    y + way * along[1] + side * across[1],
  ]
  const [a, b] = [corner(from, -1, -1), corner(to, 1, -1)]
  const [c, d] = [corner(to, 1, 1), corner(from, -1, 1)]
  return [a, b, c, a, c, d]
}

/** Figures and a colon in a part of a slip, no wider than figures should be. */
const written = (text: string, { x, up, wide, tall }: Part): Corner[] => {
  // A colon is less wide than a figure.
  const shares = [...text].map((each) => (each === ":" ? 0.4 : 1))
  const all = shares.reduce((sum, share) => sum + share, 0)
  const each = Math.min(wide / all, 0.8 * tall)
  // Thin enough for the strokes of a 3 or an 8 to stay apart
  const thick = Math.min(0.16 * tall, 0.22 * each)
  const low = up - tall / 2
  let from = x - (all * each) / 2
  return [...text].flatMap((figure, i) => {
    const start = from
    from += shares[i] * each
    if (figure === ":")
      return [0.25, 0.75].flatMap((share) =>
        rectangle(
          [start + (shares[i] * each) / 2, low + share * tall],
          ...([1.2 * thick, 1.2 * thick] as const),
        ),
      )
    const inset = 0.1 * each + thick / 2
    const corners = FIGURES[figure].map(([right, high]): Corner => [
      start + inset + right * (each - 2 * inset),
      low + thick / 2 + high * (tall - thick),
    ])
    return corners
      .slice(1)
      .flatMap((corner, k) => stroke(corners[k], corner, thick))
  })
}

/** A slice of toast this large, with its two round ears. */
const drawnToast = ([x, y]: Corner, size: number): Drawn[] =>
  [
    { by: 1, color: DRAWN.crust, out: 0.012 },
    { by: 0.76, color: DRAWN.bread, out: 0.018 },
  ].map(({ by, color, out }) => ({
    corners: [
      ...rectangle([x, y - 0.08 * size], 0.78 * size * by, 0.8 * size * by),
      ...[-0.2, 0.2].flatMap((off) =>
        disc(
          [x + off * size * by, y + 0.26 * size * by],
          ...([0.27 * size * by, 0.22 * size * by] as const),
        ),
      ),
    ],
    ...{ color, out },
  }))

const drawnEgg = ([x, y]: Corner, size: number): Drawn[] => [
  {
    corners: disc([x, y], 0.54 * size, 0.46 * size),
    color: DRAWN.rim,
    out: 0.021,
  },
  {
    corners: disc([x, y], 0.48 * size, 0.4 * size),
    color: DRAWN.white,
    out: 0.027,
  },
  {
    corners: disc([x + 0.04 * size, y + 0.03 * size], 0.21 * size, 0.2 * size),
    ...{ color: DRAWN.yolk, out: 0.033 },
  },
]

/** What a dish is drawn as, around a spot. */
const drawnDish = (what: Dish, [x, y]: Corner, size: number): Drawn[] => {
  if (what === "toast") return drawnToast([x, y], size)
  if (what === "eggs") return drawnEgg([x, y], size)
  const each = 0.8 * size
  return [
    ...drawnToast([x - 0.2 * size, y + 0.08 * size], each),
    ...drawnEgg([x + 0.16 * size, y - 0.14 * size], each),
  ]
}

/** All of a slip, around its middle. */
const drawnSlip = ({ number, what, time, isLate, width, height }: Slip) => {
  const is = isLate ? "late" : "fresh"
  const layout = layoutFor(width, height)
  const { x, up, wide, tall } = layout.dish
  return [
    {
      corners: rectangle([0, 0], width, height),
      ...{ color: PAPER[is], out: 0 },
    },
    {
      corners: [
        ...written(number, layout.number),
        ...written(time, layout.time),
      ],
      ...{ color: INK[is], out: 0.012 },
    },
    ...drawnDish(what, [x, up], Math.min(wide, tall)),
  ] satisfies Drawn[]
}

/** How large the card on a tray is that is ready, and how far it leans back. */
const CARD = { width: 0.4, height: 0.3, leans: 0.35 }

/** A card with the number of a room, that stands at the back of its tray. */
export const roomCard = (number: string): BufferGeometry => {
  const { width, height, leans } = CARD
  const part = { x: 0, up: 0, wide: 0.86 * width, tall: 0.74 * height }
  const drawn = [
    { corners: rectangle([0, 0], width, height), color: PAPER.fresh, out: 0 },
    // Its back
    {
      corners: rectangle([0, 0], width, height).toReversed(),
      ...{ color: PAPER.fresh, out: -0.004 },
    },
    { corners: written(number, part), color: INK.fresh, out: 0.006 },
  ]
  const color = new Color()
  const [places, colors, normals]: number[][] = [[], [], []]
  for (const { corners, color: hex, out } of drawn) {
    color.set(hex)
    for (const [x, y] of corners) {
      places.push(x, y, out)
      colors.push(color.r, color.g, color.b)
      normals.push(0, 0, out < 0 ? -1 : 1)
    }
  }
  const list = (all: number[]) => new BufferAttribute(new Float32Array(all), 3)
  return new BufferGeometry()
    .setAttribute("position", list(places))
    .setAttribute("normal", list(normals))
    .setAttribute("color", list(colors))
    .setAttribute(
      "surface",
      new BufferAttribute(new Float32Array((places.length / 3) * 4), 4),
    )
    .rotateX(-leans)
    .translate(0, height / 2 + 0.05, -0.2)
}

/** The most corners that one takes: with both on it, and the figures with most strokes. */
const cornersOf = (slip: Slip) =>
  drawnSlip(slip).reduce((sum, { corners }) => sum + corners.length, 0)
const FULLEST: Slip = {
  ...{ number: "88", what: "both", time: "18:88", isLate: true },
  ...{ x: 0, up: 0, width: 1, height: 1 },
}
/** A room has as many beds at most. */
const SLEEP_IN = 2

/** Shows them on the wall of the kitchen. They are drawn anew only when an order changes. */
export const createSlipsView = (stage: Stage, room: string) => {
  const { world, config, roomOf, materialOf, meshOf } = stage
  const { group } = roomOf(room)
  const own = materialOf(room)
  const { x: west } = areaOf(world.rooms[room], config)
  const wall = areaOf(world.rooms[room].floors[0], config).z
  const rails = spansOf(world, config).map(({ from, to }) =>
    varnished(
      block(
        {
          x: west + from - 0.04,
          z: wall,
          width: to - from + 0.08,
          depth: 0.05,
        },
        ...([WALL.high - 0.02, 0.05, 0x8f4d35, 0.01] as const),
      ),
    ),
  )
  group.add(meshOf(join(rails), "rails for slips", own))

  // Also once the inn has grown, as this kitchen stays as it is then
  const guestRooms = growthOf(world).map(
    (inn) => Object.keys(inn.guestRooms).length,
  )
  const most = Math.max(...guestRooms) * SLEEP_IN
  const size = most * cornersOf(FULLEST)
  const listOf = (each: number) =>
    new BufferAttribute(new Float32Array(size * each), each)
  const [places, normals] = [listOf(3), listOf(3)]
  const [colors, surfaces] = [listOf(3), listOf(4)]
  for (const list of [places, colors]) list.setUsage(DynamicDrawUsage)
  for (let i = 0; i < size; i += 1) normals.setXYZ(i, 0, 0, 1)
  const shape = new BufferGeometry()
    .setAttribute("position", places)
    .setAttribute("normal", normals)
    .setAttribute("color", colors)
    // The plain pattern, with no gloss: see `cover`.
    .setAttribute("surface", surfaces)
  const mesh = meshOf(shape, "order slips", own)
  mesh.castShadow = false
  // In front of the boards over bare patches of the wall too
  mesh.position.set(west, 0, wall + 0.08)
  group.add(mesh)

  const color = new Color()
  let shown = ""
  return (state: GameState) => {
    const slips = slipsOf(stage.world, state, config).slice(0, most)
    mesh.visible = slips.length > 0
    const now = JSON.stringify(slips)
    if (now === shown) return
    shown = now
    let at = 0
    for (const slip of slips)
      for (const { corners, color: hex, out } of drawnSlip(slip)) {
        color.set(hex)
        for (const [x, y] of corners) {
          places.setXYZ(at, slip.x + x, slip.up + y, out)
          colors.setXYZ(at, color.r, color.g, color.b)
          at += 1
        }
      }
    shape.setDrawRange(0, at)
    places.needsUpdate = colors.needsUpdate = true
  }
}
