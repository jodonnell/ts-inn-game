import { BufferAttribute, BufferGeometry } from "three"

/*
 * Puts a piece of the town together into one shape, which is drawn at once. It leaves out all
 * sides that neither the camera nor the moon ever sees, as the camera never turns, so a town
 * costs a third of what it would. Sizes are in tiles, and colours are 0xrrggbb.
 *
 * Each corner has its place and its normal, `tint` (its colour, and how much it glows,
 * or for needles and stains how near its edge is), and
 * `kind`: which pattern covers it, its gloss, which part of which house it is, for that to go
 * away, and which lamp it is, or how it sways.
 */

/** Patterns of the town: see patterns.ts. */
export const LAYERS = [
  ...(["plain", "cobbles", "slabs", "asphalt", "brick", "plaster"] as const),
  ...(["roof", "planks", "grass", "tiles", "gravel", "carpet"] as const),
  ...(["needles", "bark", "worn"] as const),
] as const
export type Layer = (typeof LAYERS)[number]

/** Brighter than this nothing glows. */
export const MOST_GLOW = 8

/** What flickers, and how: see material.ts. `cloth` sways, and hangs from its top. */
export const CHANNELS = { steady: 0, neon: 1, dying: 2, cloth: 9 } as const
export type Channel = keyof typeof CHANNELS

/**
 * What is of a tree is in no house and doesn't flicker. It has where its stem is there instead, as
 * how far it is from it: so many tiles for each step, with these in the middle, and none below `from`.
 */
export const STEM = { step: 0.0145, x: 127, z: 135, from: 16 } as const
const stepsTo = (far: number, middle: number, least: number) =>
  Math.max(least, Math.min(255, Math.round(far / STEM.step) + middle))
/** How far from its stem something is, or null if it is of no tree. */
export const stemOf = (house: number, channel: number) =>
  channel < STEM.from
    ? null
    : ([(house - STEM.x) * STEM.step, (channel - STEM.z) * STEM.step] as const)

export type Look = Readonly<{
  layer?: Layer
  /**
   * From 0 to 1. For cloth, how far a corner sways, and for needles, how much of the moon
   * stays on them where nobody looks.
   */
  gloss?: number
  glow?: number
  house?: number
  channel?: Channel
  /** Where the stem of the tree is that it is of: that opens as a whole. */
  stem?: Vec
}>

export type Vec = readonly [x: number, y: number, z: number]
/** One for all of a patch, or for each of its corners. */
export type Colors = number | readonly [number, number, number, number]

/** Towards the camera, and towards the moon. */
const SEEN: Vec = [0.45, 0.77, 0.45]
export const MOON: Vec = [-0.62, 0.72, 0.36]

const dot = (one: Vec, other: Vec) =>
  one[0] * other[0] + one[1] * other[1] + one[2] * other[2]
const minus = (one: Vec, other: Vec): Vec => [
  one[0] - other[0],
  one[1] - other[1],
  one[2] - other[2],
]
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (a: Vec): Vec => {
  const long = Math.hypot(...a) || 1
  return [a[0] / long, a[1] / long, a[2] / long]
}
const mean = (...all: readonly Vec[]): Vec =>
  unit(
    all.reduce((sum, each) => [
      sum[0] + each[0],
      sum[1] + each[1],
      sum[2] + each[2],
    ]),
  )

/** A list of numbers that grows. */
const growing = <T extends Float32Array | Int8Array | Uint8Array | Uint32Array>(
  make: (length: number) => T,
) => {
  let all = make(4096)
  let many = 0
  const makeRoom = () => {
    if (many + 4 <= all.length) return
    const more = make(all.length * 2)
    more.set(all)
    all = more
  }
  // A town has a million of them: no list is made for each.
  return {
    three(a: number, b: number, c: number) {
      makeRoom()
      all[many++] = a
      all[many++] = b
      all[many++] = c
    },
    four(a: number, b: number, c: number, d: number) {
      makeRoom()
      all[many++] = a
      all[many++] = b
      all[many++] = c
      all[many++] = d
    },
    done: () => all.slice(0, many) as T,
    length: () => many,
  }
}

/** What turns, or goes about, is seen from all sides: that `isWhole`. */
export const createMason = ({ isWhole = false } = {}) => {
  const places = growing((length) => new Float32Array(length))
  const normals = growing((length) => new Int8Array(length))
  const tints = growing((length) => new Uint8Array(length))
  const kinds = growing((length) => new Uint8Array(length))
  const corners = growing((length) => new Uint32Array(length))
  let count = 0
  // Where things are put: turned about y first, then moved
  let origin: Vec = [0, 0, 0]
  let [sin, cos, scale] = [0, 1, 1]
  let look: Look = {}

  const placed = ([x, y, z]: Vec): Vec => [
    origin[0] + (x * cos + z * sin) * scale,
    origin[1] + y * scale,
    origin[2] + (z * cos - x * sin) * scale,
  ]
  const turned = ([x, y, z]: Vec): Vec => [
    x * cos + z * sin,
    y,
    z * cos - x * sin,
  ]
  const isSeen = (normal: Vec) => dot(normal, SEEN) > 0 || dot(normal, MOON) > 0

  const corner = (
    at: Vec,
    normal: Vec,
    color: number,
    sways?: number,
    frays?: number,
  ) => {
    places.three(at[0], at[1], at[2])
    normals.four(
      Math.round(normal[0] * 127),
      Math.round(normal[1] * 127),
      Math.round(normal[2] * 127),
      0,
    )
    const { layer = "plain", gloss = 0, glow = 0, house = 0, stem } = look
    tints.four(
      (color >> 16) & 255,
      (color >> 8) & 255,
      color & 255,
      Math.min(255, Math.round((frays ?? glow / MOST_GLOW) * 255)),
    )
    kinds.four(
      LAYERS.indexOf(layer),
      Math.round((sways ?? gloss) * 255),
      stem ? stepsTo(at[0] - stem[0], STEM.x, 0) : house,
      stem
        ? stepsTo(at[2] - stem[2], STEM.z, STEM.from)
        : CHANNELS[look.channel ?? "steady"],
    )
    return count++
  }

  /** A flat or bent patch: its corners against the clock as seen from its front.
   * Needles and stains fray where `frays` is 1, and don't where it is 0. */
  const patch = (
    at: readonly [Vec, Vec, Vec, Vec],
    color: Colors,
    bent?: readonly [Vec, Vec, Vec, Vec],
    sways?: readonly [number, number, number, number],
    frays?: readonly [number, number, number, number],
  ) => {
    const world = at.map(placed)
    const flat = unit(
      cross(minus(world[2], world[0]), minus(world[3], world[1])),
    )
    if (!isWhole && !look.channel && !isSeen(flat)) return
    const [a, b, c, d] = world.map((each, i) =>
      corner(
        each,
        bent ? turned(bent[i]) : flat,
        typeof color === "number" ? color : color[i],
        sways?.[i],
        frays?.[i],
      ),
    )
    corners.three(a, b, c)
    // One with its first corner again at the end has only three.
    if (at[3] !== at[0]) corners.three(a, c, d)
  }

  const X: Vec = [1, 0, 0]
  const Y: Vec = [0, 1, 0]
  const Z: Vec = [0, 0, 1]
  const no = ([x, y, z]: Vec): Vec => [-x, -y, -z]

  const mason = {
    /** Everything in `make` is put there: turned to its left by so many quarters. */
    at({ x = 0, y = 0, z = 0, turn = 0, size = 1 }, make: () => void) {
      const before = [origin, sin, cos, scale] as const
      origin = placed([x, y, z])
      const angle = (turn * Math.PI) / 2
      const [s, c] = [Math.sin(angle), Math.cos(angle)]
      ;[sin, cos] = [sin * c + cos * s, cos * c - sin * s]
      scale *= size
      make()
      ;[origin, sin, cos, scale] = before
    },
    /** Everything in `make` looks like this. */
    with(more: Look, make: () => void) {
      const before = look
      look = { ...look, ...more }
      make()
      look = before
    },
    patch,
    /** A box, by the middle of its foot, with soft edges. */
    box(
      [x, y, z]: Vec,
      [width, height, depth]: Vec,
      color: number,
      { soft = 0.04, top = color } = {},
    ) {
      const fine = Math.min(soft, width / 3, height / 3, depth / 3)
      // Finer than this it has hard edges: nobody would see the difference.
      const e = fine < 0.012 ? 0 : fine
      const [l, r, b, t] = [x - width / 2, x + width / 2, y, y + height]
      const [n, f] = [z - depth / 2, z + depth / 2]
      patch(
        [
          [l + e, b, f],
          [r - e, b, f],
          [r - e, t - e, f],
          [l + e, t - e, f],
        ],
        color,
      )
      patch(
        [
          [r, b, f - e],
          [r, b, n + e],
          [r, t - e, n + e],
          [r, t - e, f - e],
        ],
        color,
      )
      patch(
        [
          [r - e, b, n],
          [l + e, b, n],
          [l + e, t - e, n],
          [r - e, t - e, n],
        ],
        color,
      )
      patch(
        [
          [l, b, n + e],
          [l, b, f - e],
          [l, t - e, f - e],
          [l, t - e, n + e],
        ],
        color,
      )
      patch(
        [
          [l + e, t, f - e],
          [r - e, t, f - e],
          [r - e, t, n + e],
          [l + e, t, n + e],
        ],
        top,
      )
      if (e === 0) return
      // Only what turns shows this one.
      patch(
        [
          [l + e, b, n],
          [l, b, n + e],
          [l, t - e, n + e],
          [l + e, t - e, n],
        ],
        color,
        [no(Z), no(X), no(X), no(Z)],
      )
      // Where three edges meet, there is a small side of its own.
      for (const [atX, inX, wayX, atZ, inZ, wayZ, turns] of [
        [r, r - e, X, f, f - e, Z, true],
        [r, r - e, X, n, n + e, no(Z), false],
        [l, l + e, no(X), f, f - e, Z, false],
        [l, l + e, no(X), n, n + e, no(Z), true],
      ] as const) {
        const front: Vec = [inX, t - e, atZ]
        const beside: Vec = [atX, t - e, inZ]
        const over: Vec = [inX, t, inZ]
        if (turns)
          patch([front, beside, over, front], top, [wayZ, wayX, Y, wayZ])
        else patch([beside, front, over, beside], top, [wayX, wayZ, Y, wayX])
      }
      // The edges go over from one side to the next.
      patch(
        [
          [l + e, t - e, f],
          [r - e, t - e, f],
          [r - e, t, f - e],
          [l + e, t, f - e],
        ],
        top,
        [Z, Z, Y, Y],
      )
      patch(
        [
          [r, t - e, f - e],
          [r, t - e, n + e],
          [r - e, t, n + e],
          [r - e, t, f - e],
        ],
        top,
        [X, X, Y, Y],
      )
      patch(
        [
          [l, t - e, n + e],
          [l, t - e, f - e],
          [l + e, t, f - e],
          [l + e, t, n + e],
        ],
        top,
        [no(X), no(X), Y, Y],
      )
      patch(
        [
          [r - e, t - e, n],
          [l + e, t - e, n],
          [l + e, t, n + e],
          [r - e, t, n + e],
        ],
        top,
        [no(Z), no(Z), Y, Y],
      )
      patch(
        [
          [r - e, b, f],
          [r, b, f - e],
          [r, t - e, f - e],
          [r - e, t - e, f],
        ],
        color,
        [Z, X, X, Z],
      )
      patch(
        [
          [l, b, f - e],
          [l + e, b, f],
          [l + e, t - e, f],
          [l, t - e, f - e],
        ],
        color,
        [no(X), Z, Z, no(X)],
      )
      patch(
        [
          [r, b, n + e],
          [r - e, b, n],
          [r - e, t - e, n],
          [r, t - e, n + e],
        ],
        color,
        [X, no(Z), no(Z), X],
      )
    },
    /** Something turned on a lathe: how wide it is at each height, from its foot. */
    lathe(
      [x, y, z]: Vec,
      profile: readonly (readonly [radius: number, height: number])[],
      color: number | ((row: number, side: number) => number),
      sides = 10,
      flat = false,
    ) {
      const at = (radius: number, height: number, side: number): Vec => {
        const angle = (side / sides) * 2 * Math.PI
        return [
          x + Math.sin(angle) * radius,
          y + height,
          z + Math.cos(angle) * radius,
        ]
      }
      profile.slice(1).forEach(([radius, height], row) => {
        const [below, low] = profile[row]
        const [rise, run] = [height - low, below - radius]
        const long = Math.hypot(rise, run) || 1
        for (let side = 0; side < sides; side += 1) {
          const out = (by: number): Vec => {
            const angle = ((side + (flat ? 0.5 : by)) / sides) * 2 * Math.PI
            return [
              (Math.sin(angle) * rise) / long,
              run / long,
              (Math.cos(angle) * rise) / long,
            ]
          }
          const own = typeof color === "number" ? color : color(row, side)
          patch(
            [
              at(below, low, side),
              at(below, low, side + 1),
              at(radius, height, side + 1),
              at(radius, height, side),
            ],
            own,
            [out(0), out(1), out(1), out(0)],
          )
        }
      })
    },
    /** A round post with a lid. */
    post(
      [x, y, z]: Vec,
      radius: number,
      height: number,
      color: number,
      { sides = radius > 0.12 ? 12 : 7, top = radius } = {},
    ) {
      mason.lathe(
        [x, y, z],
        [
          [radius, 0],
          [top, height],
          [0, height],
        ],
        color,
        sides,
      )
    },
    ball(
      [x, y, z]: Vec,
      [wide, tall, deep]: Vec,
      color: number,
      sides = 9,
      rings = 6,
    ) {
      const on = (side: number, ring: number): readonly [Vec, Vec] => {
        const [a, b] = [(side / sides) * 2 * Math.PI, (ring / rings) * Math.PI]
        const out: Vec = [
          Math.sin(a) * Math.sin(b),
          -Math.cos(b),
          Math.cos(a) * Math.sin(b),
        ]
        return [
          [x + out[0] * wide, y + out[1] * tall, z + out[2] * deep],
          unit([out[0] / wide, out[1] / tall, out[2] / deep]),
        ]
      }
      for (let ring = 0; ring < rings; ring += 1)
        for (let side = 0; side < sides; side += 1) {
          const four = [
            on(side, ring),
            on(side + 1, ring),
            on(side + 1, ring + 1),
            on(side, ring + 1),
          ]
          patch(
            four.map(([at]) => at) as unknown as [Vec, Vec, Vec, Vec],
            color,
            four.map(([, normal]) => normal) as unknown as [Vec, Vec, Vec, Vec],
          )
        }
    },
    /** A rod through these points. */
    rod(points: readonly Vec[], radius: number, color: number, sides = 5) {
      const rings = points.map((point, i) => {
        const way = unit(
          minus(
            points[Math.min(points.length - 1, i + 1)],
            points[Math.max(0, i - 1)],
          ),
        )
        const side = unit(cross(way, Math.abs(way[1]) > 0.9 ? X : Y))
        const up = cross(side, way)
        return Array.from(
          { length: sides + 1 },
          (_, by): readonly [Vec, Vec] => {
            const angle = (by / sides) * 2 * Math.PI
            const [s, c] = [Math.sin(angle), Math.cos(angle)]
            const out: Vec = [
              side[0] * c + up[0] * s,
              side[1] * c + up[1] * s,
              side[2] * c + up[2] * s,
            ]
            return [
              [
                point[0] + out[0] * radius,
                point[1] + out[1] * radius,
                point[2] + out[2] * radius,
              ],
              out,
            ]
          },
        )
      })
      rings.slice(1).forEach((ring, i) => {
        for (let by = 0; by < sides; by += 1) {
          const four = [rings[i][by + 1], rings[i][by], ring[by], ring[by + 1]]
          patch(
            four.map(([at]) => at) as unknown as [Vec, Vec, Vec, Vec],
            color,
            four.map(([, normal]) => normal) as unknown as [Vec, Vec, Vec, Vec],
          )
        }
      })
    },
    /** Three corners against the clock. */
    flap(a: Vec, b: Vec, c: Vec, color: number) {
      patch(
        [a, b, c, c],
        color,
        [mean(cross(minus(b, a), minus(c, a)))].flatMap((n) => [
          n,
          n,
          n,
          n,
        ]) as unknown as [Vec, Vec, Vec, Vec],
      )
    },
    /** Something flat on the ground, or on a table. */
    lying(
      [x, y, z]: Vec,
      [width, depth]: readonly [number, number],
      color: number,
      turn = 0,
    ) {
      mason.at({ x, y, z, turn }, () => {
        const [w, d] = [width / 2, depth / 2]
        patch(
          [
            [-w, 0, d],
            [w, 0, d],
            [w, 0, -d],
            [-w, 0, -d],
          ],
          color,
        )
      })
    },
    /** Cloth that hangs from its top, from here to there, and sways. Seen from both sides. */
    cloth(from: Vec, to: Vec, long: number, color: number, stripes?: number) {
      mason.with({ channel: "cloth" }, () => {
        const parts = stripes === undefined ? 2 : 6
        for (let i = 0; i < parts; i += 1) {
          const at = (share: number, down: number): Vec => [
            from[0] + (to[0] - from[0]) * share,
            from[1] + (to[1] - from[1]) * share - down,
            from[2] + (to[2] - from[2]) * share,
          ]
          const [one, two] = [i / parts, (i + 1) / parts]
          const own = i % 2 === 1 && stripes !== undefined ? stripes : color
          patch(
            [at(one, long), at(two, long), at(two, 0), at(one, 0)],
            own,
            undefined,
            [1, 1, 0, 0],
          )
        }
      })
    },
    size: () => count,
    /** Where something is in the town that is put here now, and which way it looks. */
    placeOf: placed,
    wayOf: turned,
    /** All of it as one shape, or null if there is nothing. */
    finish(): BufferGeometry | null {
      if (count === 0) return null
      const shape = new BufferGeometry()
      shape.setAttribute("position", new BufferAttribute(places.done(), 3))
      shape.setAttribute("normal", new BufferAttribute(normals.done(), 4, true))
      shape.setAttribute("tint", new BufferAttribute(tints.done(), 4, true))
      shape.setAttribute("kind", new BufferAttribute(kinds.done(), 4, false))
      shape.setIndex(new BufferAttribute(corners.done(), 1))
      shape.computeBoundingSphere()
      return shape
    },
  }
  return mason
}
export type Mason = ReturnType<typeof createMason>
