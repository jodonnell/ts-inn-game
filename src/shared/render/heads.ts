import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from "three"
import { JOINTS, moveWith, type Share } from "./figures"
import { block, rod, surface, type Corner3 } from "./shapes"
import { FACE, HEAD, SIDES, signOf } from "./stance"

/*
 * Heads of clay: a lumpy ball with a hole for a mouth, two great eyes that melt
 * into one another, and what little hair there is. Places are from the middle of
 * the head, but for what is given back, which is in the person's own space.
 */

const INK = 0x2a1f20
const WHITE = 0xf4ebe0
const TOOTH = 0xf6ebdc

/** A swell of the clay that way, by so much of its size, and so wide. */
type Lump = readonly [x: number, y: number, z: number, by: number, wide: number]

export type HeadLook = Readonly<{
  skin: number
  /** Half its width, its height and its depth. */
  size: Corner3
  /** Wider below its middle, or above it when it is less than 0. */
  pear: number
  lumps: readonly Lump[]
  /** How big the eyes are, and the pupils as a share of that. */
  eye: number
  pupil: number
  mouth: Readonly<{ wide: number; open: number; hang: number }>
  /** Each by where it is, its size, and how far it leans. */
  teeth: readonly (readonly [x: number, w: number, h: number, tilt: number])[]
}>

/** The top of the mouth in its middle. */
const LIP = -0.143
/** How far in the hollow of the mouth goes. */
const HOLLOW = 0.15
const ROWS = { around: 30, skin: 12, hollow: 4 }

/** How far a head goes that way, and how far ahead its skin is at a place. */
const lumpy = ({ size, pear, lumps }: HeadLook) => {
  const all = lumps.map(([x, y, z, by, wide]) => ({
    ...{ way: new Vector3(x, y, z).normalize(), by, wide },
  }))
  const far = (way: Vector3) =>
    all.reduce(
      (sum, lump) =>
        sum + lump.by * Math.exp((way.dot(lump.way) - 1) / lump.wide),
      1,
    )
  const out = (way: Vector3) => {
    const wide = far(way) * (1 - pear * way.y)
    return new Vector3(
      way.x * wide * size[0],
      way.y * far(way) * size[1],
      way.z * wide * size[2],
    )
  }
  /** The way from the middle to a place, as `out` takes it. */
  const wayTo = (place: Vector3) => {
    const way = new Vector3(
      place.x / size[0],
      place.y / size[1],
      place.z / size[2],
    )
    const narrow = 1 - (pear * way.y) / (way.length() || 1)
    way.x /= narrow
    way.z /= narrow
    return way
  }
  const ahead = (x: number, y: number) => {
    let [from, to] = [0, 0.7]
    for (let i = 0; i < 16; i += 1) {
      const middle = (from + to) / 2
      const way = wayTo(new Vector3(x, y, middle))
      const length = way.length() || 1
      if (length < far(way.divideScalar(length))) from = middle
      else to = middle
    }
    return from
  }
  return { out, wayTo, ahead }
}

type Corner = Readonly<{ place: Vector3; color: Color; share: Share }>

/**
 * One skin through these corners, closed all round, with soft light over all of
 * it. It is seen from the side where the rows go up and the columns right.
 */
const closedSkin = (rows: readonly (readonly Corner[])[]) => {
  const around = rows[0].length
  const corners = rows.flat()
  const { length: count } = corners
  const data = {
    position: new Float32Array(count * 3),
    color: new Float32Array(count * 3),
    skinIndex: new Uint8Array(count * 4),
    skinWeight: new Float32Array(count * 4),
  }
  corners.forEach(({ place, color, share }, i) => {
    place.toArray(data.position, i * 3)
    data.position[i * 3 + 1] += HEAD.y
    color.toArray(data.color, i * 3)
    share.forEach(([joint, part], by) => {
      data.skinIndex[i * 4 + by] = JOINTS.indexOf(joint)
      data.skinWeight[i * 4 + by] = part
    })
  })
  const index: number[] = []
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let i = 0; i < around; i += 1) {
      const [here, next] = [row * around + i, row * around + ((i + 1) % around)]
      index.push(here, next, here + around, next, next + around, here + around)
    }
  }
  const shape = new BufferGeometry()
    .setIndex(index)
    .setAttribute("position", new BufferAttribute(data.position, 3))
    .setAttribute("color", new BufferAttribute(data.color, 3))
    .setAttribute("skinIndex", new BufferAttribute(data.skinIndex, 4))
    .setAttribute("skinWeight", new BufferAttribute(data.skinWeight, 4))
  shape.computeVertexNormals()
  const loose = shape.toNonIndexed()
  shape.dispose()
  return loose.setAttribute(
    "surface",
    new BufferAttribute(
      new Float32Array(loose.getAttribute("position").count * 4),
      4,
    ),
  )
}

/** The head from behind up to its lips, and on into the hollow of its mouth. */
const skull = (look: HeadLook) => {
  const { out, wayTo, ahead } = lumpy(look)
  const { wide, open, hang } = look.mouth
  const skin = new Color(look.skin)
  const [near, deep] = [0.6, 0.12].map((by) => skin.clone().multiplyScalar(by))
  const middle = LIP - open / 2
  const rim = Array.from({ length: ROWS.around }, (_, i) => {
    const turn = (i / ROWS.around) * 2 * Math.PI
    const [x, up] = [Math.cos(turn) * wide, Math.sin(turn)]
    const y = LIP - hang * Math.cos(turn) ** 2 + (up < 0 ? open * up : 0)
    return new Vector3(x, y, ahead(x, y))
  })
  /** The lips go along with an open mouth, and their ends with a smile. */
  const shareOf = (x: number, part: number): Share => {
    const end = part * Math.min(1, Math.abs(x) / wide) ** 2
    return [
      ["head", 1 - part],
      ["corners", end],
      ["gape", part - end],
    ]
  }
  /** What is opposite the mouth: every line from its rim ends there. */
  const behind = wayTo(new Vector3(0, middle, ahead(0, middle)))
    .normalize()
    .negate()
  const ways = rim.map((place) => {
    const way = wayTo(place).normalize()
    return { way, angle: way.angleTo(behind) }
  })
  const rows: Corner[][] = []
  for (let row = ROWS.skin; row > 0; row -= 1) {
    const share = row / ROWS.skin
    // Closer together at the lips
    const gone = 0.35 * share ** 2 + 0.65 * share
    const part = row === 1 ? 0.55 : row === 2 ? 0.15 : 0
    rows.push(
      ways.map(({ way, angle }, i) => {
        const place = out(
          way
            .clone()
            .multiplyScalar(Math.sin((1 - gone) * angle))
            .addScaledVector(behind, Math.sin(gone * angle))
            .normalize(),
        )
        return { place, color: skin, share: shareOf(rim[i].x, part) }
      }),
    )
  }
  for (let row = 0; row <= ROWS.hollow; row += 1) {
    const turn = (row / ROWS.hollow) * (Math.PI / 2)
    const small = Math.max(0.02, Math.cos(turn))
    const color =
      row === 0 ? skin : near.clone().lerp(deep, (row - 1) / (ROWS.hollow - 1))
    rows.push(
      rim.map(({ x, y, z }) => ({
        place: new Vector3(
          x * small,
          middle + (y - middle) * small,
          z - HOLLOW * Math.sin(turn),
        ),
        ...{ color, share: shareOf(x * small, 1) },
      })),
    )
  }
  return closedSkin(rows)
}

/** Puts something made for an eye of size 1 in its place, on that side. */
const inEye = (sign: 1 | -1, size: number) => {
  const { x, up, ahead, turn, flat } = FACE.eye
  return new Matrix4()
    .makeTranslation(sign * x, HEAD.y + up, ahead)
    .multiply(new Matrix4().makeRotationY(sign * turn))
    .multiply(new Matrix4().makeScale(size, size, size * flat))
}

/** How far ahead the skin of the eyes is there, or nothing where they aren't. */
const eyesAhead = (size: number, x: number, y: number) => {
  let most = -Infinity
  for (const side of SIDES) {
    const back = inEye(signOf(side), size).invert()
    const from = new Vector3(x, HEAD.y + y, 1).applyMatrix4(back)
    const way = new Vector3(x, HEAD.y + y, 0).applyMatrix4(back).sub(from)
    const [a, b, c] = [way.dot(way), from.dot(way), from.dot(from) - 1]
    const root = b * b - a * c
    if (root > 0) most = Math.max(most, 1 - (-b - Math.sqrt(root)) / a)
  }
  return most
}

/** A ball around an eye, from so far under its middle to over it. */
const shell = (
  matrix: Matrix4,
  [columns, rows]: readonly [number, number],
  risesAt: (v: number) => number,
  color: number | ((u: number, v: number) => number),
) =>
  surface(
    columns,
    rows,
    (u, v) => {
      const [across, rise] = [(1 - u) * Math.PI, risesAt(v)]
      return new Vector3(
        Math.cos(across),
        Math.sin(across) * Math.sin(rise),
        Math.sin(across) * Math.cos(rise),
      )
        .applyMatrix4(matrix)
        .toArray()
    },
    color,
  )

const RIGHT_ANGLE = Math.PI / 2
/** How far round an eye the lashes at the edge of its lid go. */
const LASHES = 0.22

/**
 * An eye, and its lid as it is when shut. The lid turns back over the eye into
 * the head: see `figures.ts`.
 */
const eye = (side: (typeof SIDES)[number], look: HeadLook) => {
  const sign = signOf(side)
  const lidRows = 9
  /** The lashes are its first row. */
  const lidAt = (v: number) =>
    -1.06 * RIGHT_ANGLE +
    (v < 1.5 / lidRows
      ? v * lidRows * LASHES
      : LASHES +
        (2 * RIGHT_ANGLE - 0.3 - LASHES) * ((v * lidRows - 1) / (lidRows - 1)))
  // A little towards the nose, and up
  const [x, y] = [-0.27 * sign, 0.03]
  const pupil = surface(
    ...([12, 1] as const),
    (u, v) => {
      const turn = u * 2 * Math.PI
      const [right, up] = [
        x + (1 - v) * look.pupil * Math.cos(turn),
        y + (1 - v) * look.pupil * Math.sin(turn),
      ]
      return new Vector3(right, up, Math.sqrt(1 - right ** 2 - up ** 2))
        .applyMatrix4(inEye(sign, look.eye * 1.02))
        .toArray()
    },
    INK,
  )
  return [
    ...[
      shell(
        inEye(sign, look.eye),
        [14, 9],
        // All but its back
        (v) => (v - 0.5) * 1.3 * Math.PI,
        WHITE,
      ),
      pupil,
    ].map((shape) => moveWith(shape, `${side}Eye`)),
    moveWith(
      shell(inEye(sign, look.eye * 1.06), [14, lidRows], lidAt, (_, v) =>
        v < 1 / lidRows ? INK : look.skin,
      ),
      `${side}Lid`,
    ),
  ]
}

const teeth = (look: HeadLook) => {
  const { ahead } = lumpy(look)
  const { wide, hang } = look.mouth
  return look.teeth.map(([x, width, height, tilt]) => {
    const top = LIP - hang * (x / wide) ** 2
    const shape = block(
      { x: -width / 2, z: -0.016, width, depth: 0.032 },
      ...([-height, height, TOOTH, 0.013] as const),
    )
      .rotateZ(tilt)
      // Its root is behind the lip.
      .translate(x, HEAD.y + top + 0.012, ahead(x, top) - 0.018)
    return moveWith(shape, "gape")
  })
}

/** What a face is made of, and where more can be put on it. */
export type Head = Readonly<{
  shapes: BufferGeometry[]
  /** On its skin that way from its middle, and so far off it. */
  on: (way: Corner3, off?: number) => Corner3
  /** So far off what is in front there, be it an eye or its skin. */
  before: (x: number, y: number, off?: number) => Corner3
}>

export const makeHead = (look: HeadLook): Head => {
  const { out, ahead } = lumpy(look)
  return {
    shapes: [
      skull(look),
      ...SIDES.flatMap((side) => eye(side, look)),
      ...teeth(look),
    ],
    on(way, off = 0) {
      const to = new Vector3(...way).normalize()
      const { x, y, z } = out(to).addScaledVector(to, off)
      return [x, HEAD.y + y, z]
    },
    before: (x, y, off = 0) => [
      x,
      HEAD.y + y,
      Math.max(ahead(x, y), eyesAhead(look.eye, x, y)) + off,
    ],
  }
}

/** Thin hairs that stand on a head: where from, how far aside, and how long. */
export const wisps = (
  { on }: Head,
  hairs: readonly (readonly [way: Corner3, aside: number, long: number])[],
  color = INK,
) =>
  hairs.map(([way, aside, long]) => {
    const [x, y, z] = on(way, -0.01)
    return rod(
      [0, 0.35, 0.7, 1].map(
        (share) =>
          [
            x + aside * share ** 2 + 0.25 * x * share,
            y + 0.88 * long * Math.sin(1.75 * share),
            z - 0.03 * share,
          ] as const,
      ),
      ...([0.0085, color, 6] as const),
    )
  })

/** A stroke on a brow, on their left as it is given: along x, and how high. */
type Stroke = readonly (readonly [x: number, up: number])[]

/** Strokes right before what is there, the same on both sides. */
export const strokes = (
  { before }: Head,
  drawn: readonly Stroke[],
  thick: number,
  color = INK,
) =>
  SIDES.flatMap((side) =>
    drawn.map((stroke) => {
      const spots = stroke.map(([x, up]) => before(signOf(side) * x, up, 0.014))
      // Straight over the step from an eye to the head
      const over = spots.map(([x, y, z], i): Corner3 => {
        const [last, next] = [spots[i - 1], spots[i + 1]]
        return [x, y, last && next ? Math.max(z, (last[2] + next[2]) / 2) : z]
      })
      return rod(over, thick, color, 5)
    }),
  )

/** Brows of these strokes, which can be raised and tilted. */
export const brows = (...drawn: Parameters<typeof strokes>) => {
  const each = strokes(...drawn)
  return each.map((shape, i) =>
    moveWith(shape, i < each.length / 2 ? "leftBrow" : "rightBrow"),
  )
}
