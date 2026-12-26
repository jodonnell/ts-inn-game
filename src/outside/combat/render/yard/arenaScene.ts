import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  MeshBasicMaterial,
  PointLight,
  type BufferGeometry,
  type Material,
} from "three"
import type { Rect } from "@/src/shared/sim/places"
import type { DrawnArena, ThingKind } from "@/src/outside/combat/sim/yard/arena"
import { lump } from "@/src/shared/render/bodies"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import {
  block,
  cover,
  IRON,
  join,
  mixed,
  post,
  rod,
  spindle,
  surface,
  varnished,
  type Area,
} from "@/src/shared/render/shapes"

/*
 * A yard at night: its ground, its fence, what stands in it, the front of the inn along its
 * north side, and the light. One tile is one unit, as in the inn.
 */

const UNITS = 3200
export const areaOf = ({ x, y, width, height }: Rect): Area => ({
  ...{ x: x / UNITS, z: y / UNITS },
  ...{ width: width / UNITS, depth: height / UNITS },
})

/** The same mess for the same number, from 0 to 1. */
export const mess = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

const PLANKS = [0x8a6238, 0x7b5530, 0x966c40]
const crateAt = (
  { x, z, width, depth }: Area,
  bottom: number,
  tall: number,
) => {
  const inner = {
    x: x + 0.05,
    z: z + 0.05,
    width: width - 0.1,
    depth: depth - 0.1,
  }
  const edge = 0.11
  const beams = [
    [x, z],
    [x + width - edge, z],
    [x, z + depth - edge],
    [x + width - edge, z + depth - edge],
  ].map(([left, top]) =>
    varnished(
      block(
        { x: left, z: top, width: edge, depth: edge },
        ...([bottom, tall, 0xa87b48, 0.02] as const),
      ),
      true,
    ),
  )
  const rims = [bottom, bottom + tall - edge].flatMap((y) => [
    varnished(
      block(
        { x, z: z + depth - 0.08, width, depth: 0.08 },
        ...([y, edge, 0xa87b48, 0.02] as const),
      ),
    ),
    varnished(
      block(
        { x: x + width - 0.08, z, width: 0.08, depth },
        ...([y, edge, 0xa87b48, 0.02] as const),
      ),
    ),
  ])
  const lid = Array.from({ length: 4 }, (_, i) =>
    varnished(
      block(
        { x, z: z + (depth * i) / 4 + 0.01, width, depth: depth / 4 - 0.02 },
        ...([bottom + tall - 0.03, 0.05, PLANKS[i % 3], 0.015] as const),
      ),
    ),
  )
  return [
    varnished(block(inner, bottom, tall - 0.03, 0x6d4a2a, 0)),
    ...beams,
    ...rims,
    ...lid,
  ]
}

const wheel = (x: number, z: number, radius: number) => {
  const round = Array.from({ length: 13 }, (_, i) => {
    const turn = (i / 12) * 2 * Math.PI
    return [
      x + Math.cos(turn) * radius,
      radius + 0.03 + Math.sin(turn) * radius,
      z,
    ] as const
  })
  const spokes = Array.from({ length: 4 }, (_, i) => {
    const turn = (i / 4) * Math.PI
    const [dx, dy] = [Math.cos(turn) * radius, Math.sin(turn) * radius]
    return rod(
      [
        [x - dx, radius + 0.03 - dy, z],
        [x + dx, radius + 0.03 + dy, z],
      ],
      ...([0.025, 0x5d3f24] as const),
    )
  })
  return [rod(round, 0.05, 0x4a3220, 24), ...spokes]
}

export const MAKERS: Readonly<
  Record<ThingKind, (area: Area) => BufferGeometry[]>
> = {
  crate: (area) => crateAt(area, 0, 0.85),
  crates: (area) => {
    const { x, z, width, depth } = area
    const across = width >= depth
    const half = across
      ? { width: width / 2, depth }
      : { width, depth: depth / 2 }
    const next = across
      ? { x: x + width / 2, z, ...half }
      : { x, z: z + depth / 2, ...half }
    return [
      ...crateAt({ x, z, ...half }, 0, 0.95),
      ...crateAt(next, 0, 0.75),
      ...crateAt(
        { x: x + 0.15, z: z + 0.1, width: 0.7, depth: 0.7 },
        ...([0.95, 0.55] as const),
      ),
    ]
  },
  well({ x, z, width }) {
    const [mx, mz, r] = [x + width / 2, z + width / 2, width / 2]
    const stones = [0, 1, 2].flatMap((row) =>
      Array.from({ length: 14 }, (_, i) => {
        const turn = ((i + (row % 2) / 2) / 14) * 2 * Math.PI
        const color = mixed(0x7c8290, 0x565b69, mess(row * 20 + i))
        return lump(
          [
            mx + Math.cos(turn) * (r - 0.14),
            0.14 + row * 0.22,
            mz + Math.sin(turn) * (r - 0.14),
          ],
          [0.14, 0.12, 0.21],
          color,
          { turn: -turn, sides: 7, rings: 5 },
        )
      }),
    )
    const roofed = (side: 1 | -1) =>
      varnished(
        surface(
          6,
          1,
          (u, v) =>
            side === 1
              ? [mx - 1 + 2 * u, 1.55 + 0.45 * v, mz + 0.75 * (1 - v)]
              : [mx + 1 - 2 * u, 1.55 + 0.45 * v, mz - 0.75 * (1 - v)],
          (u) => PLANKS[Math.floor(u * 6) % 3],
        ),
      )
    return [
      ...stones,
      // Deep and dark
      spindle(
        { x: mx, z: mz },
        [
          [r - 0.2, 0.45],
          [0, 0.45],
        ],
        ...([0x05070c, 20] as const),
      ),
      ...[-1, 1].map((side) =>
        post(
          { x: mx + side * (r - 0.12), z: mz },
          0.06,
          0.05,
          0.6,
          1.1,
          0x6b4a2c,
        ),
      ),
      varnished(
        block(
          { x: mx - 0.95, z: mz - 0.04, width: 1.9, depth: 0.08 },
          ...([1.28, 0.08, 0x6b4a2c, 0.02] as const),
        ),
      ),
      rod(
        [
          [mx, 1.3, mz],
          [mx, 0.95, mz],
        ],
        ...([0.015, 0xc9b489] as const),
      ),
      post({ x: mx, z: mz }, 0.1, 0.13, 0.72, 0.24, 0x8a6238),
      roofed(1),
      roofed(-1),
    ]
  },
  cart: ({ x, z, width, depth }) => [
    varnished(
      block(
        { x, z: z + 0.1, width, depth: depth - 0.2 },
        ...([0.42, 0.12, 0x7b5530, 0.02] as const),
      ),
    ),
    ...[z + 0.1, z + depth - 0.2].map((at) =>
      varnished(
        block(
          { x, z: at, width, depth: 0.08 },
          ...([0.52, 0.34, 0x8f6538, 0.02] as const),
        ),
      ),
    ),
    ...wheel(x + width * 0.27, z + depth - 0.03, 0.4),
    ...wheel(x + width * 0.75, z + depth - 0.03, 0.4),
    // Hay, and what somebody has left on it
    ...Array.from({ length: 16 }, (_, i) =>
      lump(
        [
          x + 0.35 + mess(i) * (width - 0.7),
          0.62 + mess(i + 40) * 0.22,
          z + 0.35 + mess(i + 80) * (depth - 0.7),
        ],
        [0.32, 0.16, 0.22],
        mixed(0xcaa24a, 0x9a7a34, mess(i + 9)),
        { turn: mess(i + 3) * 6, sides: 6, rings: 4 },
      ),
    ),
  ],
  tree({ x, z, width, depth }) {
    const [mx, mz] = [x + width / 2, z + depth / 2]
    const bark = 0x594a42
    const branch = (turn: number, from: number, far: number, up: number) =>
      rod(
        [
          [mx, from, mz],
          [
            mx + Math.cos(turn) * far * 0.5,
            from + up * 0.35,
            mz + Math.sin(turn) * far * 0.5,
          ],
          [mx + Math.cos(turn) * far, from + up, mz + Math.sin(turn) * far],
        ],
        ...([0.06, bark] as const),
      )
    return [
      spindle(
        { x: mx, z: mz },
        [
          [0.5, 0],
          [0.33, 0.18],
          [0.24, 0.6],
          [0.2, 1.4],
          [0.14, 2.1],
          [0.05, 2.7],
          [0, 2.75],
        ],
        ...([bark, 9] as const),
      ),
      branch(0.4, 1.5, 1.1, 0.9),
      branch(2.3, 1.2, 0.9, 0.8),
      branch(3.9, 1.8, 1, 0.7),
      branch(5.3, 1.4, 1.2, 1.1),
      branch(1.4, 2.1, 0.6, 0.7),
    ]
  },
  trunk({ x, z, width, depth }) {
    const r = Math.min(width, depth) / 2 - 0.05
    const at = { x: x + width / 2, z: z + depth / 2 }
    const along = spindle(
      { x: 0, z: 0 },
      [
        [0, -width / 2],
        [r * 0.95, -width / 2],
        [r, -width / 4],
        [r * 0.94, 0],
        [r, width / 4],
        [r * 0.9, width / 2],
        [0, width / 2],
      ],
      ...([0x5d4636, 11] as const),
    )
      .rotateZ(-Math.PI / 2)
      .translate(at.x, r, at.z)
    return [
      along,
      rod(
        [
          [at.x + 0.4, r, at.z],
          [at.x + 0.55, r + 0.45, at.z + 0.1],
          [at.x + 0.5, r + 0.75, at.z + 0.2],
        ],
        ...([0.07, 0x5d4636] as const),
      ),
    ]
  },
}

/** Trodden grass and earth, in patches. It goes on beyond the fence. */
const groundOf = (width: number, depth: number) => {
  const wide = 14
  const step = 0.5
  const [columns, rows] = [
    Math.round((width + 2 * wide) / step),
    Math.round((depth + 2 * wide) / step),
  ]
  const noise = (x: number, z: number, size: number) => {
    const [cx, cz] = [x / size, z / size]
    const [ix, iz] = [Math.floor(cx), Math.floor(cz)]
    const smooth = (t: number) => t * t * (3 - 2 * t)
    const [fx, fz] = [smooth(cx - ix), smooth(cz - iz)]
    const at = (dx: number, dz: number) =>
      mess((ix + dx) * 57 + (iz + dz) * 131)
    const one = at(0, 0) * (1 - fx) + at(1, 0) * fx
    const other = at(0, 1) * (1 - fx) + at(1, 1) * fx
    return one * (1 - fz) + other * fz
  }
  const colorAt = (x: number, z: number) => {
    const isInside = x > 0 && z > 0 && x < width && z < depth
    const earth = noise(x + 90, z + 50, 5) * 0.65 + noise(x, z, 1.3) * 0.35
    const fine = noise(x + 7, z + 3, 0.6)
    const grass = mixed(0x557a42, 0x3d6238, fine)
    if (!isInside) return mixed(grass, 0x1d2f25, 0.45)
    const soil = mixed(0x8a7252, 0x75604a, fine)
    return mixed(grass, soil, Math.min(1, Math.max(0, (earth - 0.42) * 6)))
  }
  const ground = surface(
    ...([columns, rows] as const),
    (u, v) => [-wide + u * columns * step, 0, depth + wide - v * rows * step],
    () => 0xffffff,
  )
  // By its corners and not by its squares, so that it goes over smoothly
  const [places, colors] = [
    ground.getAttribute("position"),
    ground.getAttribute("color"),
  ]
  const color = new Color()
  for (let i = 0; i < places.count; i += 1) {
    color.set(colorAt(places.getX(i), places.getZ(i)))
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  return ground
}

/** Tufts of grass and pebbles, by which one sees how fast one goes. */
const tuftsOf = (width: number, depth: number, things: readonly Area[]) =>
  Array.from({ length: 420 }, (_, i) => {
    const x = mess(i + 300) * width
    const z = mess(i + 900) * depth
    const isUnder = things.some(
      (each) =>
        x > each.x - 0.2 &&
        z > each.z - 0.2 &&
        x < each.x + each.width + 0.2 &&
        z < each.z + each.depth + 0.2,
    )
    if (isUnder) return []
    if (i % 4 === 0) {
      const r = 0.05 + mess(i) * 0.06
      const stone = mixed(0x9a96a0, 0x6d6a78, mess(i + 1))
      return [
        lump([x, r * 0.4, z], [r * 1.3, r * 0.7, r], stone, {
          ...{ turn: mess(i + 2) * 6, sides: 6, rings: 4 },
        }),
      ]
    }
    const green = mixed(0x6f9a4c, 0x4a7540, mess(i + 4))
    return [-1, 0, 1].map((side) =>
      rod(
        [
          [x + side * 0.03, 0, z],
          [
            x + side * (0.09 + mess(i + side) * 0.05),
            0.13 + mess(i + 5 + side) * 0.1,
            z + (mess(i + 6 + side) - 0.5) * 0.12,
          ],
        ],
        ...([0.014, green] as const),
      ),
    )
  }).flat()

const fenceOf = (width: number, depth: number) => {
  const shapes: BufferGeometry[] = []
  const picket = (x: number, z: number, i: number, tall: number) =>
    shapes.push(
      varnished(
        block(
          { x: x - 0.07, z: z - 0.07, width: 0.14, depth: 0.14 },
          ...([0, tall + mess(i) * 0.08, 0x6a5138, 0.02] as const),
        ),
        true,
      ),
    )
  for (const [x, tall] of [
    [-0.15, 0.95],
    [width + 0.15, 0.6],
  ]) {
    for (let z = 0; z <= depth; z += 1.5) picket(x, z, z, tall)
    for (const up of [0.4, 0.75])
      shapes.push(
        varnished(
          block(
            { x: x - 0.03, z: 0, width: 0.06, depth },
            ...([up * tall, 0.09, 0x7a5e41, 0.02] as const),
          ),
        ),
      )
  }
  const z = depth + 0.15
  for (let x = 0; x <= width; x += 1.5) picket(x, z, x + 60, 0.6)
  for (const up of [0.4, 0.75])
    shapes.push(
      varnished(
        block(
          { x: 0, z: z - 0.03, width, depth: 0.06 },
          ...([up * 0.6, 0.09, 0x7a5e41, 0.02] as const),
        ),
      ),
    )
  return shapes
}

const WALL = { z: -0.75, tall: 4.4 }
/** The inn as one sees it from out here. */
const frontOf = (width: number) => {
  const middle = width / 2
  const { z, tall } = WALL
  const windows = Array.from(
    { length: Math.floor(width / 3) },
    (_, i) => 1.5 + i * 3,
  ).filter((x) => Math.abs(x - middle) > 1.4)
  const frame = (x: number, bottom: number, wide: number, high: number) =>
    [
      { x: x - wide / 2 - 0.09, width: 0.09, bottom, high },
      { x: x + wide / 2, width: 0.09, bottom, high },
      { x: x - 0.03, width: 0.06, bottom, high },
      {
        x: x - wide / 2 - 0.13,
        width: wide + 0.26,
        bottom: bottom - 0.1,
        high: 0.1,
      },
      {
        x: x - wide / 2 - 0.13,
        width: wide + 0.26,
        bottom: bottom + high,
        high: 0.1,
      },
      { x: x - wide / 2, width: wide, bottom: bottom + high / 2, high: 0.05 },
    ].map((each) =>
      block(
        { x: each.x, z: z - 0.02, width: each.width, depth: 0.14 },
        ...([each.bottom, each.high, 0xe9dfc9, 0.015] as const),
      ),
    )
  const solid = [
    cover(
      block(
        { x: -9, z: z - 2, width: width + 18, depth: 2 },
        0,
        tall,
        0xb98d74,
        0,
      ),
      ...(["plaster", 0] as const),
    ),
    // What it stands on, and under its roof
    block(
      { x: -9, z: z - 0.05, width: width + 18, depth: 0.16 },
      0,
      0.42,
      0x6b6470,
    ),
    block(
      { x: -9, z: z - 0.2, width: width + 18, depth: 0.5 },
      tall - 0.2,
      0.22,
      0xe9dfc9,
    ),
    ...windows.flatMap((x) => [
      ...frame(x, 1, 1, 1.3),
      ...frame(x, 3, 0.9, 0.95),
    ]),
    // The door, its steps, and a little roof over it
    varnished(
      block(
        { x: middle - 0.6, z: z - 0.02, width: 1.2, depth: 0.12 },
        0.2,
        2.1,
        0x7a2f2c,
        0.03,
      ),
      true,
    ),
    ...frame(middle, 0.2, 1.24, 2.15).slice(0, 2),
    block({ x: middle - 1.1, z, width: 2.2, depth: 0.62 }, 0, 0.12, 0x8b8593),
    block(
      { x: middle - 0.9, z, width: 1.8, depth: 0.36 },
      0.12,
      0.12,
      0x9a94a2,
    ),
    block({ x: middle - 1.15, z, width: 2.3, depth: 0.7 }, 2.5, 0.12, 0x5a3a33),
    ...[-1.02, 1.02].map((by) =>
      post({ x: middle + by, z: z + 0.58 }, 0.05, 0.05, 0.12, 2.4, 0xe9dfc9),
    ),
  ]
  const lit = [
    ...windows.flatMap((x, i) => [
      ...(mess(i + 2) > 0.3 ? [{ x, bottom: 1, wide: 1, high: 1.3 }] : []),
      ...(mess(i + 31) > 0.55 ? [{ x, bottom: 3, wide: 0.9, high: 0.95 }] : []),
    ]),
    { x: middle, bottom: 1.5, wide: 0.7, high: 0.5 },
  ]
  const dark = windows.flatMap((x) => [
    { x, bottom: 1, wide: 1, high: 1.3 },
    { x, bottom: 3, wide: 0.9, high: 0.95 },
  ])
  const pane = (
    { x, bottom, wide, high }: (typeof lit)[number],
    out: number,
    color: number,
  ) =>
    block(
      { x: x - wide / 2, z: z - 0.03, width: wide, depth: 0.03 + out },
      bottom,
      high,
      color,
      0,
    )
  return {
    solid: [...solid, ...dark.map((each) => pane(each, 0.035, 0x1b2334))],
    lit: lit.map((each) =>
      pane(each, each.x === middle ? 0.115 : 0.05, 0xffffff),
    ),
  }
}

const bushes = (width: number, depth: number) =>
  Array.from({ length: 46 }, (_, i) => {
    const isWest = i % 2 === 0
    const along = mess(i) * (depth + 6)
    const out = 1.2 + mess(i + 70) * 4
    const size = 0.7 + mess(i + 20) * 0.9
    const [x, z] = isWest ? [-out, along] : [width + out + 1.5, along - 2]
    return lump(
      ...([
        [x, size * 0.5, z],
        [size, size * 0.8, size],
        mixed(0x24402e, 0x18302a, mess(i + 5)),
      ] as const),
      { sides: 8, rings: 6 },
    )
  })

/** How bright a light is in the lamp's own colour, for it to glow. */
const LIT_WINDOW = [2.6, 1.55, 0.6] as const

export const isKnown = (kind: string): kind is ThingKind =>
  Object.hasOwn(MAKERS, kind)

export const createArenaScene = (arena: DrawnArena, material: Material) => {
  const width = arena.size.width / UNITS
  const depth = arena.size.height / UNITS
  const group = new Group()
  const shapes: BufferGeometry[] = []
  const add = (
    shape: BufferGeometry,
    name: string,
    by = material,
    shaded = SHADED,
  ) => {
    shapes.push(shape)
    const mesh = readyMesh(shape, by, name, shaded)
    group.add(mesh)
    return mesh
  }
  add(groundOf(width, depth), "ground", material, { receives: true })
  add(
    join([
      ...fenceOf(width, depth),
      ...bushes(width, depth),
      ...arena.things.flatMap(({ kind, ...area }) =>
        isKnown(kind) ? MAKERS[kind](areaOf(area)) : [],
      ),
    ]),
    "things",
  )
  add(
    join(tuftsOf(width, depth, arena.things.map(areaOf))),
    "tufts",
    material,
    {
      receives: true,
    },
  )
  const front = frontOf(width)
  add(join(front.solid), "front")
  const glass = new MeshBasicMaterial()
  glass.color.setRGB(...LIT_WINDOW)
  add(join(front.lit), "windows", glass, {})

  const lamp = new MeshBasicMaterial()
  lamp.color.setRGB(4, 2.4, 0.9)
  const lanterns = [
    { x: width / 2 - 1.02, y: 2.2, z: WALL.z + 0.62 },
    { x: width / 2 + 1.02, y: 2.2, z: WALL.z + 0.62 },
    { x: 0, y: 1.15, z: 0 },
    { x: width, y: 0.85, z: depth },
    { x: 0, y: 1.15, z: depth },
  ]
  add(
    join(
      lanterns.map(({ x, y, z }) =>
        lump([x, y, z], [0.09, 0.13, 0.09], 0xffffff),
      ),
    ),
    ...(["lanterns", lamp, {}] as const),
  )
  add(
    join(
      lanterns.flatMap(({ x, y, z }) => [
        post({ x, z }, 0.12, 0.05, y + 0.12, 0.09, IRON),
        post({ x, z }, 0.09, 0.1, y - 0.18, 0.05, IRON),
      ]),
    ),
    "irons",
  )

  const sky = new HemisphereLight(0x8fa6e0, 0x3a3448, 1.7)
  const moon = new DirectionalLight(0xc3d2ff, 2.5)
  moon.position
    .set(-9, 17, 5)
    .add(moon.target.position.set(width / 2, 0, depth / 2))
  moon.castShadow = true
  moon.shadow.mapSize.set(2048, 2048)
  const reach = Math.max(width, depth) * 0.75
  Object.assign(moon.shadow.camera, {
    ...{ left: -reach, right: reach, top: reach, bottom: -reach },
    ...{ near: 1, far: 50 },
  })
  moon.shadow.bias = -0.0006
  moon.shadow.normalBias = 0.03
  const lights = [
    ...[width * 0.2, width / 2, width * 0.8].map((x, i) => {
      const light = new PointLight(0xffb45e, i === 1 ? 26 : 14, 11, 1.6)
      light.position.set(x, 2.1, 1)
      return light
    }),
    ...lanterns.slice(3).map(({ x, y, z }) => {
      const light = new PointLight(0xffa850, 9, 7, 1.6)
      light.position.set(x + (x > 0 ? -0.4 : 0.4), y + 0.5, z - 0.4)
      return light
    }),
  ]
  group.add(sky, moon, moon.target, ...lights)
  return {
    group,
    size: { width, depth },
    /** Without a graphics card, there is only the light of the sky. */
    setPlain(isPlain: boolean) {
      moon.castShadow = !isPlain
    },
    dispose() {
      for (const shape of shapes) shape.dispose()
      for (const each of [glass, lamp]) each.dispose()
      moon.dispose()
    },
  }
}
export type ArenaScene = ReturnType<typeof createArenaScene>
