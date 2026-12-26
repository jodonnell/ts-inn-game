import { BOARD, LAID_AGAIN, laidBoards } from "@/src/shared/sim/floorBoards"
import { randomFrom } from "@/src/shared/sim/random"
import { lerp } from "./easing"

/*
 * Pictures of what floors and walls are covered with, painted pixel by pixel
 * from numbers. They are pale: the colour of a thing is that of its shape, and
 * this only tints it, so one pattern does for walls of any colour. Beside red,
 * green and blue, each pixel has its gloss: seams and grout have none.
 */

/** Every pattern is as big as this, and they follow one another in this order. */
export const SIZE = { width: 1024, height: 512 }
export const PATTERNS = [
  ...(["plain", "boards", "wood", "tiles"] as const),
  ...(["glazed", "plaster", "sprigs", "cobbles"] as const),
  ...([
    "wornBoards",
    "wornWood",
    "stained",
    "wallpaper",
    "threadbare",
  ] as const),
] as const

export type Pattern = (typeof PATTERNS)[number]

/** How many tiles each covers from side to side: half as many up and down. */
export const ACROSS: Readonly<Record<Pattern, number>> = {
  ...{ plain: 1, boards: LAID_AGAIN, wood: 4 },
  ...{ tiles: 4, glazed: 4, plaster: 4, sprigs: 4 },
  ...{ cobbles: 4, wornBoards: LAID_AGAIN, wornWood: 4 },
  ...{ stained: 4, wallpaper: 4, threadbare: 4 },
}

type Tint = readonly [red: number, green: number, blue: number]
type Paint = (red: number, green: number, blue: number, gloss: number) => void

const smooth = (from: number, to: number, value: number) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return share * share * (3 - 2 * share)
}

/** Streaks from 0 to 1 that run along x, and repeat after this many pixels. */
const GRAIN = 256
const paintGrain = () => {
  const random = randomFrom(5)
  const grain = new Float32Array(GRAIN * GRAIN)
  for (const [knots, thick, strength] of [
    [2, 16, 0.4],
    [4, 4, 0.3],
    [8, 1, 0.3],
  ]) {
    const rows = GRAIN / thick
    const values = Float32Array.from({ length: knots * rows }, random)
    for (let y = 0; y < GRAIN; y += 1) {
      const row = y / thick
      const [above, below] = [Math.floor(row), (Math.floor(row) + 1) % rows]
      for (let x = 0; x < GRAIN; x += 1) {
        const knot = (x * knots) / GRAIN
        const [left, right] = [Math.floor(knot), (Math.floor(knot) + 1) % knots]
        const share = smooth(0, 1, knot - left)
        const at = (line: number) =>
          lerp(values[line * knots + left], values[line * knots + right], share)
        grain[y * GRAIN + x] += strength * lerp(at(above), at(below), row % 1)
      }
    }
  }
  return grain
}

/** Wood of one tree is seldom the same: each board is tinted like one of these. */
const WOODS: readonly Tint[] = [
  [1, 1, 1],
  [0.95, 0.91, 0.87],
  [0.87, 0.82, 0.77],
  [0.98, 0.93, 0.85],
  [0.8, 0.73, 0.67],
  [0.92, 0.9, 0.9],
]

/**
 * A piece of wood, `along` and `across` its grain in pixels, and `inside` from
 * the nearest edge of it.
 */
const paintWood = (
  paint: Paint,
  grain: Float32Array,
  look: number,
  along: number,
  across: number,
  inside: number,
) => {
  const [red, green, blue] = WOODS[Math.floor(look * WOODS.length)]
  const start = Math.floor(look * 7919)
  const streak =
    grain[((across + start * 37) & 255) * GRAIN + ((along + start) & 255)]
  // Dark in the gap, then a little worn and pale along the edge.
  const gap = smooth(0.7, 2, inside)
  const worn = 1 + 0.05 * (1 - smooth(2, 4.5, inside))
  const light = (1.06 - 0.3 * streak) * worn * lerp(0.36, 1, gap)
  // Where it is darker it is redder, too.
  const gloss = gap * (0.62 + 0.38 * ((look * 13) % 1)) * (1 - 0.35 * streak)
  paint(
    red * light,
    green * light,
    blue * light * (1.02 - 0.06 * streak),
    gloss,
  )
}

/** How far into something of this size a place is, from its nearer side. */
const fromSide = (at: number, size: number) => Math.min(at, size - at)

/** Paints one pattern: what it does for each of its pixels, from its corner. */
type Painter = Readonly<{
  /** Only so much is painted, and then repeated. */
  width: number
  height: number
  at: (x: number, y: number, paint: Paint) => void
}>

/** For each pixel along each row: its board, and how far from an end it is. */
const boardAtEach = () => {
  const perTile = SIZE.width / ACROSS.boards
  return laidBoards().map((row) =>
    Array.from({ length: SIZE.width }, (_, x) => {
      const place = (x + 0.5) / perTile
      const along = place < row[0].from ? place + ACROSS.boards : place
      const { from, to, look } = row.find((board) => along < board.to)!
      return { look, inside: fromSide(along - from, to - from) * perTile }
    }),
  )
}

const DEEP = (BOARD * SIZE.width) / ACROSS.boards

const boards = (grain: Float32Array): Painter => {
  const laid = boardAtEach()
  const deep = DEEP
  return {
    ...SIZE,
    at(x, y, paint) {
      const row = Math.floor((y + 0.5) / deep)
      const { look, inside } = laid[row][x]
      const fromGap = Math.min(inside, fromSide(y + 0.5 - row * deep, deep))
      paintWood(paint, grain, look, x, y, fromGap)
    },
  }
}

/** Wood with no seams, for doors and rails: its grain runs from side to side. */
const wood = (grain: Float32Array): Painter => ({
  ...{ width: GRAIN, height: GRAIN },
  at(x, y, paint) {
    const light = 1.06 - 0.34 * grain[y * GRAIN + x]
    paint(light, light * 0.99, light * 0.97, 0.75 + 0.25 * light)
  },
})

/** What a picture is like in one of its pixels, before it is worn. */
const sample = (painter: Painter, x: number, y: number) => {
  let seen: [Tint, number] = [[1, 1, 1], 0]
  painter.at(x, y, (red, green, blue, gloss) => {
    seen = [[red, green, blue], gloss]
  })
  return seen
}

/**
 * Boards that were never varnished again: grey and pale where people walk, dark where
 * something was spilt, with gaps between them and a nail or two at their ends.
 */
const wornBoards = (grain: Float32Array): Painter => {
  const laid = boardAtEach()
  const fresh = boards(grain)
  const [walked, spilt, scuffs] = [
    swells(10, 5, 51),
    swells(7, 4, 57),
    swells(24, 40, 61),
  ]
  return {
    ...SIZE,
    at(x, y, paint) {
      const [across, up] = [(x + 0.5) / SIZE.width, (y + 0.5) / SIZE.height]
      const { look, inside } = laid[Math.floor((y + 0.5) / DEEP)][x]
      const inRow = (y + 0.5) % DEEP
      const [[red, green, blue], gloss] = sample(fresh, x, y)
      const fromGap = Math.min(inside, fromSide(inRow, DEEP))
      const gap = smooth(1, 3.4, fromGap)
      const pale =
        0.75 * smooth(0.42, 0.72, walked(across, up)) +
        0.3 * smooth(0.55, 0.8, scuffs(across, up))
      const dark = smooth(0.62, 0.78, spilt(across, up))
      const isNail =
        Math.hypot(inside - 7, fromSide(inRow, DEEP) - 6.5) < 1.7 &&
        (look * 29) % 1 < 0.7
      // Some boards are of another wood than those beside them.
      const own = 0.86 + 0.32 * ((look * 17) % 1)
      const light =
        own * (1 - 0.18 * dark) * lerp(0.3, 1, gap) * (isNail ? 0.3 : 1)
      const worn = Math.min(1, pale) * 0.6 * (1 - dark)
      const grey = 0.92 + 0.12 * (red - 0.8)
      paint(
        lerp(red, grey, worn) * light,
        lerp(green, grey * 0.97, worn) * light,
        lerp(blue, grey * 0.92, worn) * light,
        gloss * 0.3 * (1 - worn),
      )
    },
  }
}

/** Wood with scratches along its grain, and spots where the varnish has come off. */
const wornWood = (grain: Float32Array): Painter => {
  const fresh = wood(grain)
  const [spots, edges, scratches] = [
    swells(15, 23, 71),
    swells(47, 61, 73),
    swells(4, 64, 79),
  ]
  return {
    ...{ width: GRAIN, height: GRAIN },
    at(x, y, paint) {
      const [across, up] = [(x + 0.5) / GRAIN, (y + 0.5) / GRAIN]
      const [[red, green, blue], gloss] = sample(fresh, x, y)
      const chipped = smooth(
        ...([0.76, 0.79] as const),
        0.75 * spots(across, up) + 0.25 * edges(across, up),
      )
      const scratched = smooth(0.8, 0.95, scratches(across, up))
      const light = 0.9 - 0.22 * scratched
      paint(
        lerp(red * light, 1.05, chipped),
        lerp(green * light, 1.02, chipped),
        lerp(blue * light, 0.95, chipped),
        gloss * 0.5 * (1 - chipped),
      )
    },
  }
}

/** Porcelain with a soft edge, and grout around it. */
const paintTile = (
  paint: Paint,
  inside: number,
  [red, green, blue]: Tint,
  look: number,
  grout = 0.7,
) => {
  const tile = smooth(1.2, 2.8, inside)
  const edge = 1 - smooth(2.8, 9, inside)
  const light = (0.95 + 0.05 * look) * (1 - 0.06 * edge)
  const at = (color: number) => lerp(grout, color * light, tile)
  paint(at(red), at(green), at(blue) * 0.99, tile * (1 - 0.5 * edge))
}

const WHITE: Tint = [1, 1, 1]
const OLIVE: Tint = [0.5, 0.53, 0.3]

/** Big white tiles on the floor, with a small olive one where four meet. */
const tiles = (): Painter => {
  const side = SIZE.width / ACROSS.tiles / 2
  const small = side * 0.19
  const looks = Array.from({ length: 16 }, randomFrom(3))
  return {
    ...{ width: side * 4, height: side * 4 },
    at(x, y, paint) {
      const [inX, inY] = [(x % side) + 0.5, (y % side) + 0.5]
      const [sideX, sideY] = [fromSide(inX, side), fromSide(inY, side)]
      const fromSmall = (sideX + sideY - small) * Math.SQRT1_2
      const look = looks[Math.floor(y / side) * 4 + Math.floor(x / side)]
      if (fromSmall < 0) paintTile(paint, -fromSmall, OLIVE, look)
      else paintTile(paint, Math.min(sideX, sideY, fromSmall), WHITE, look)
    },
  }
}

/** Small glazed bricks for walls, each a little different from the next. */
const glazed = (): Painter => {
  const perTile = SIZE.width / ACROSS.glazed
  const [wide, tall] = [perTile / 4, perTile / 8]
  const looks = Array.from({ length: 8 * 16 }, randomFrom(9))
  return {
    ...{ width: perTile * 2, height: perTile * 2 },
    at(x, y, paint) {
      const row = Math.floor(y / tall)
      const along = (x + (row % 2) * (wide / 2)) % (perTile * 2)
      const look = looks[row * 8 + Math.floor(along / wide)]
      const inside = Math.min(
        fromSide((along % wide) + 0.5, wide),
        fromSide((y % tall) + 0.5, tall),
      )
      const tint = 0.88 + 0.12 * look
      paintTile(paint, inside, [tint, 0.5 + 0.5 * tint, 1], look, 0.8)
    },
  }
}

/** Troughs and swells from 0 to 1, so many across, that repeat. */
const swells = (columns: number, rows: number, seed: number) => {
  const values = Float32Array.from({ length: columns * rows }, randomFrom(seed))
  const at = (column: number, row: number) =>
    values[(row % rows) * columns + (column % columns)]
  /** `across` and `up` go from 0 to 1 over the whole. */
  return (across: number, up: number) => {
    const [x, y] = [across * columns, up * rows]
    const [column, row] = [Math.floor(x), Math.floor(y)]
    const [right, rise] = [smooth(0, 1, x - column), smooth(0, 1, y - row)]
    return lerp(
      lerp(at(column, row), at(column + 1, row), right),
      lerp(at(column, row + 1), at(column + 1, row + 1), right),
      rise,
    )
  }
}

/** Plaster put on by hand: soft patches, and the strokes of a trowel. */
const plaster = (): Painter => {
  const side = SIZE.height
  const patches = swells(5, 5, 31)
  const strokes = swells(9, 26, 37)
  const grit = swells(96, 96, 41)
  return {
    ...{ width: side, height: side },
    at(x, y, paint) {
      const [across, up] = [(x + 0.5) / side, (y + 0.5) / side]
      const light =
        0.9 +
        0.05 * patches(across, up) +
        0.05 * strokes(across, up) +
        0.03 * grit(across, up)
      paint(light, light * 0.995, light * 0.985, 0.6 + 0.4 * light)
    },
  }
}

/** How wide a crack is, in pixels, and between which heights each goes, in tiles. */
const CRACK = 1.3
const CRACKS = [
  { at: 0.09, from: 1, to: 1.85, lean: 0.11 },
  { at: 0.37, from: 0.7, to: 1.3, lean: -0.08 },
  { at: 0.58, from: 1.35, to: 1.9, lean: -0.12 },
  { at: 0.83, from: 0.75, to: 1.6, lean: 0.07 },
]

/**
 * What has come over a wall in years, `up` in tiles from the floor: damp from its
 * top, in runs, brown rings where it dried, and cracks. It gives what is left of the
 * light, and how brown it is.
 */
const oldWall = () => {
  const [runs, blots, wobble, dirt] = [
    swells(26, 1, 83),
    swells(7, 4, 89),
    swells(1, 26, 97),
    swells(5, 3, 101),
  ]
  const height = SIZE.height / (SIZE.width / 4)
  return (x: number, y: number) => {
    const [across, share] = [(x + 0.5) / SIZE.width, (y + 0.5) / SIZE.height]
    const up = share * height
    const long = 0.2 + 0.85 * runs(across, 0) ** 2
    const run =
      smooth(1.88 - long, 1.8, up) *
      (1 - smooth(1.9, 1.99, up)) *
      (0.25 + 0.75 * runs(across, 0))
    const blot = blots(across, share)
    // Only here and there, as the same ones come again along a wall
    const ring =
      (1 - smooth(0.008, 0.035, Math.abs(blot - 0.7))) *
      smooth(0.5, 0.75, dirt(across + 0.3, share))
    const inRing = smooth(0.68, 0.74, blot)
    // Grubby over the rail, where hands and backs of chairs were
    const low = smooth(0.62, 0.7, up) * (1 - smooth(0.75, 1.1, up))
    const crack = CRACKS.some(({ at, from, to, lean }) => {
      if (up < from || up > to) return false
      const middle = at + lean * (up - from) + 0.02 * wobble(0, share)
      const away = Math.abs(across - middle) * SIZE.width
      return away < CRACK * (0.4 + 0.6 * Math.min(1, 4 * (to - up)))
    })
    const brown = Math.min(
      1,
      0.45 * run +
        0.35 * ring +
        0.16 * inRing +
        0.3 * low * dirt(across, share),
    )
    return { brown, light: crack ? 0.5 : 1 - 0.1 * dirt(across, share) }
  }
}

/** A colour with some of these brown stains on it. */
const paintStained = (
  paint: Paint,
  [red, green, blue]: Tint,
  { brown, light }: Readonly<{ brown: number; light: number }>,
) =>
  paint(
    red * light * lerp(1, 0.72, brown),
    green * light * lerp(1, 0.66, brown),
    blue * light * lerp(1, 0.52, brown),
    0.3,
  )

/** Plaster that nobody has painted for years. */
const stained = (): Painter => {
  const fresh = plaster()
  const age = oldWall()
  return {
    ...SIZE,
    at(x, y, paint) {
      const [tint] = sample(fresh, x % fresh.width, y % fresh.height)
      paintStained(paint, tint, age(x, y))
    },
  }
}

/** Old striped paper with a flower in every other stripe, and all of that on it. */
const wallpaper = (): Painter => {
  const age = oldWall()
  const wide = SIZE.width / 16
  const faded = swells(6, 3, 103)
  return {
    ...SIZE,
    at(x, y, paint) {
      const stripe = Math.floor(x / wide) % 2
      const inStripe = ((x % wide) + 0.5) / wide - 0.5
      const row = ((y % (2 * wide)) + 0.5) / wide - 1
      const away = Math.hypot(inStripe, row)
      const petals = 0.15 + 0.07 * Math.cos(5 * Math.atan2(row, inStripe))
      const flower = stripe * (1 - smooth(-0.02, 0.04, away - petals))
      const line = smooth(0.42, 0.45, Math.abs(inStripe))
      const left =
        1 - 0.6 * faded((x + 0.5) / SIZE.width, (y + 0.5) / SIZE.height)
      const by = (color: number, bloom: number) =>
        lerp(
          1,
          lerp(stripe ? 1 : color, bloom, Math.max(flower, 0.5 * line)),
          left,
        )
      paintStained(
        paint,
        [by(0.74, 0.8), by(0.84, 0.52), by(0.66, 0.42)],
        age(x, y),
      )
    },
  }
}

/** Cloth that is walked or sat thin in places, down to the threads across it. */
const threadbare = (): Painter => {
  const [thin, edges, dirt] = [
    swells(9, 5, 107),
    swells(53, 29, 109),
    swells(7, 4, 113),
  ]
  return {
    ...SIZE,
    at(x, y, paint) {
      const [across, down] = [(x + 0.5) / SIZE.width, (y + 0.5) / SIZE.height]
      const bare = smooth(
        ...([0.66, 0.9] as const),
        0.8 * thin(across, down) + 0.2 * edges(across, down),
      )
      const thread = 0.94 + 0.06 * Math.sin((y * Math.PI) / 4)
      const light = 1 - 0.16 * dirt(across, down)
      const by = (of: number) => lerp(light, of * thread, 0.45 * bare)
      paint(by(1.3), by(1.36), by(1.3), 0)
    },
  }
}

/** Small flowers in a lattice of fine lines. */
const sprigs = (): Painter => {
  const side = SIZE.width / ACROSS.sprigs / 2
  return {
    ...{ width: side, height: side },
    at(x, y, paint) {
      // Around the nearest flower, which are in the corners and the middle
      const near = (value: number) => Math.abs(value - Math.round(value))
      const [across, up] = [(x + 0.5) / side, (y + 0.5) / side]
      const corner = [near(across), near(up)]
      const middle = [near(across - 0.5), near(up - 0.5)]
      const [right, rise] =
        corner[0] + corner[1] < middle[0] + middle[1] ? corner : middle
      const away = Math.hypot(right, rise)
      const petals = 0.085 + 0.05 * Math.cos(4 * Math.atan2(rise, right))
      const flower = 1 - smooth(-0.015, 0.015, away - petals)
      const heart = 1 - smooth(0.02, 0.04, away)
      const lattice = 1 - smooth(0.008, 0.028, 0.5 - right - rise)
      const tint = Math.max(flower * (1 - heart), 0.55 * lattice)
      paint(
        lerp(1, 0.68, tint),
        lerp(1, 0.8, tint),
        lerp(1, 0.93, tint),
        lerp(0.3, 0.9, tint),
      )
    },
  }
}

/**
 * Rounded stones in rows, each a little different, with dark joints where the
 * rain stands and shines most.
 */
const cobbles = (): Painter => {
  const perTile = SIZE.width / ACROSS.cobbles
  const [wide, tall] = [perTile / 4, perTile / 5]
  const across = 16
  const looks = Array.from({ length: across * 10 }, randomFrom(13))
  return {
    ...{ width: wide * across, height: tall * 10 },
    at(x, y, paint) {
      const row = Math.floor(y / tall)
      const along = (x + (row % 2) * (wide / 2)) % (wide * across)
      const look = looks[row * across + Math.floor(along / wide)]
      // From the middle of the stone, as a share of its half size
      const right = ((along % wide) + 0.5) / wide - 0.5
      const up = ((y % tall) + 0.5) / tall - 0.5
      const away = Math.hypot(right * 2.1, up * 2.3) ** 3
      const stone = 1 - smooth(0.55, 0.95, away)
      const tint = 0.78 + 0.22 * look
      const joint = 0.42
      paint(
        lerp(joint, tint * (0.94 + 0.06 * look), stone),
        lerp(joint, tint * 0.97, stone),
        lerp(joint * 1.05, tint, stone),
        lerp(0.9, 0.35 + 0.4 * look, stone),
      )
    },
  }
}

const PAINTERS: Readonly<
  Record<Exclude<Pattern, "plain">, (grain: Float32Array) => Painter>
> = {
  ...{ boards, wood, tiles, glazed, plaster, sprigs, cobbles },
  ...{ wornBoards, wornWood, stained, wallpaper, threadbare },
}

/**
 * How much light a tint leaves, where tints go as eyes see them. In amounts of
 * light, the graphics card has far less to do to make its smaller copies.
 */
const byteOf = (tint: number) => 255 * Math.min(1, 0.95 * tint) ** 2

/**
 * All of them one after another, with red, green, blue and gloss in bytes. It stops after
 * each row of pixels.
 */
const paintByRows = function* () {
  const { width, height } = SIZE
  const grain = paintGrain()
  const pixels = new Uint8Array(width * height * 4 * PATTERNS.length)
  for (const [layer, name] of PATTERNS.entries()) {
    const start = layer * width * height * 4
    const picture = pixels.subarray(start, start + width * height * 4)
    if (name === "plain") {
      picture.fill(255)
      continue
    }
    const painter = PAINTERS[name](grain)
    let at = 0
    const paint: Paint = (red, green, blue, gloss) => {
      picture[at] = byteOf(red)
      picture[at + 1] = byteOf(green)
      picture[at + 2] = byteOf(blue)
      picture[at + 3] = Math.min(255, gloss * 255)
    }
    for (let y = 0; y < painter.height; y += 1) {
      const row = y * width * 4
      at = row
      for (let x = 0; x < painter.width; x += 1, at += 4) {
        painter.at(x, y, paint)
      }
      const painted = picture.slice(row, row + painter.width * 4)
      for (let x = painter.width; x < width; x += painter.width) {
        picture.set(painted, row + x * 4)
      }
      yield
    }
    const painted = painter.height * width * 4
    for (let by = painted; by < picture.length; by += painted) {
      picture.copyWithin(by, 0, painted)
    }
  }
  return pixels
}

let painting: ReturnType<typeof paintByRows> | undefined
let painted: Uint8Array<ArrayBuffer> | undefined

/** Goes on for so many rows. */
const goOn = (rows: number) => {
  painting ??= paintByRows()
  for (let row = 0; row < rows && !painted; row += 1) {
    const { done, value } = painting.next()
    if (done) painted = value
  }
}

/** So many take some milliseconds. */
const ROWS_AT_ONCE = 16

/**
 * They are the same every time, so they are painted only once. `stillHere` is called over
 * and over meanwhile: see `createGameView`.
 */
export const paintPatterns = (stillHere = () => {}) => {
  while (!painted) {
    goOn(ROWS_AT_ONCE)
    stillHere()
  }
  return painted
}

/** Paints some more of them, and says whether all are done. */
export const paintSome = () => {
  goOn(ROWS_AT_ONCE)
  return painted !== undefined
}

/**
 * Paints them bit by bit from now on, while the page goes on as ever. All of it takes
 * most of a second, for which the game would else stand still as it starts.
 */
export const paintAhead = () => {
  setTimeout(() => {
    goOn(ROWS_AT_ONCE)
    if (!painted) paintAhead()
  })
}
