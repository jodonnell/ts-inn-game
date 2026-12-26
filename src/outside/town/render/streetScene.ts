import {
  AdditiveBlending,
  BufferAttribute,
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  MeshBasicMaterial,
  PointLight,
  type BufferGeometry,
  type Material,
} from "three"
import type { TownMap } from "@/src/outside/town/sim/place"
import { lump } from "@/src/shared/render/bodies"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import {
  block,
  cover,
  IRON,
  join,
  mixed,
  post,
  spindle,
  surface,
  varnished,
  type Area,
} from "@/src/shared/render/shapes"
import {
  areaOf,
  isKnown,
  MAKERS,
  mess,
  type ArenaScene,
} from "@/src/outside/combat/render/yard/arenaScene"

/*
 * The street of the first town as plain as can be: ground, walls that one looks over, and
 * boxes for most of what stands there. It only knows the map's data, so that another map can
 * be walked through before anybody has drawn it. One tile is one unit.
 */

const UNITS = 3200
/** Walls are cut off here, for one to see what is behind them. */
const CUT = 1.05
const LAMP = [4, 2.4, 0.9] as const

const GROUNDS: Readonly<Record<string, readonly [number, number]>> = {
  road: [0x6d6a78, 0x55525f],
  square: [0x8c8478, 0x736b62],
  floor: [0x9a7248, 0x84603c],
}
const GRASS = [0x4b6e3e, 0x3a5c35] as const

type Shape = (area: Area) => BufferGeometry[]
const boxed =
  (tall: number, color: number, top = color): Shape =>
  (area) => [
    varnished(block(area, 0, tall, color, 0.03)),
    block(
      {
        x: area.x + 0.06,
        z: area.z + 0.06,
        width: area.width - 0.12,
        depth: area.depth - 0.12,
      },
      ...([tall, 0.03, top, 0] as const),
    ),
  ]
/** What lies on it, for one to see that it can be looked through. */
const stocked =
  (tall: number, color: number): Shape =>
  (area) => [
    ...boxed(tall, color, mixed(color, 0xffffff, 0.12))(area),
    ...Array.from({ length: 5 }, (_, i) => {
      const isWide = area.width > area.depth
      const along = (i + 0.7) / 5.6
      return lump(
        [
          area.x + area.width * (isWide ? along : 0.5),
          tall + 0.13,
          area.z + area.depth * (isWide ? 0.5 : along),
        ],
        [0.09, 0.13, 0.09],
        [0xd9b45c, 0x6fa3a0, 0xc96f4a, 0xe9dfc9, 0x7c8f4e][i],
      )
    }),
  ]

const SHAPES: Readonly<Record<string, Shape>> = {
  wall: (area) => [
    cover(block(area, 0, CUT, 0xb99a86, 0), "plaster", 0),
    // Pale where it is cut, so that a house is seen from above
    block(area, CUT, 0.05, 0xf0e2cc, 0),
  ],
  hedge: (area) => [
    block(area, 0, 0.7, 0x2c4a34, 0.1),
    ...Array.from(
      { length: Math.round(area.width * area.depth * 0.5) },
      (_, i) =>
        lump(
          [
            area.x + mess(i + area.x) * area.width,
            0.75,
            area.z + mess(i + 50 + area.z) * area.depth,
          ],
          [0.75, 0.5, 0.65],
          mixed(0x35583c, 0x24402e, mess(i + 9)),
          { sides: 7, rings: 5 },
        ),
    ),
  ],
  counter: boxed(0.75, 0x7b4a30, 0xc9a26a),
  table: boxed(0.6, 0x7b5530, 0xd8c6a0),
  bench: boxed(0.4, 0x7b5530, 0x966c40),
  oven: (area) => [
    ...boxed(1.35, 0x8a4a3a, 0x6b3a30)(area),
    block(
      {
        x: area.x + area.width * 0.25,
        z: area.z + area.depth - 0.02,
        width: area.width * 0.5,
        depth: 0.06,
      },
      ...([0.35, 0.45, 0x20100c, 0] as const),
    ),
  ],
  shelf: stocked(1.15, 0x6b4a2c),
  cupboard: stocked(1, 0x845a38),
  sacks: ({ x, z, width, depth }) =>
    Array.from({ length: 6 }, (_, i) =>
      lump(
        [
          x + (width * ((i % 3) + 0.5)) / 3,
          0.26 + (i > 2 ? 0.34 : 0),
          z + depth * (i > 2 ? 0.4 : 0.55),
        ],
        [width / 6 + 0.06, 0.27, depth / 2.2],
        mixed(0xe6d6b0, 0xcbb588, mess(i)),
      ),
    ),
  car: ({ x, z, width, depth }) => [
    block({ x, z, width, depth }, 0.28, 0.45, 0x3f6f78, 0.12),
    block(
      {
        x: x + width * 0.28,
        z: z + 0.12,
        width: width * 0.45,
        depth: depth - 0.24,
      },
      ...([0.73, 0.42, 0x26343c, 0.1] as const),
    ),
    ...[0.18, 0.78].flatMap((along) =>
      [z + 0.02, z + depth - 0.14].map((at) =>
        block(
          { x: x + width * along - 0.28, z: at, width: 0.56, depth: 0.12 },
          ...([0.02, 0.5, 0x1d1a1c, 0.05] as const),
        ),
      ),
    ),
  ],
  fountain({ x, z, width }) {
    const at = { x: x + width / 2, z: z + width / 2 }
    const r = width / 2
    return [
      spindle(
        at,
        [
          [r, 0],
          [r, 0.5],
          [r - 0.2, 0.5],
          [r - 0.2, 0.34],
          [0, 0.34],
        ],
        ...([0x9a96a0, 28] as const),
      ),
      spindle(
        at,
        [
          [r - 0.22, 0.4],
          [0, 0.41],
        ],
        ...([0x2f5d78, 28] as const),
      ),
      post(at, 0.2, 0.13, 0.34, 0.9, 0x8b8593),
      lump([at.x, 1.3, at.z], [0.3, 0.12, 0.3], 0x9a96a0),
    ]
  },
  /** One looks at it from outside, and goes in by the light. */
  inn: ({ x, z, width, depth }) => {
    const south = z + depth
    return [
      cover(block({ x, z, width, depth }, 0, 3.6, 0xb98d74, 0), "plaster", 0),
      block(
        { x: x - 0.2, z: south - 0.2, width: width + 0.4, depth: 0.5 },
        ...([3.4, 0.25, 0xe9dfc9] as const),
      ),
      block({ x, z: south - 0.05, width, depth: 0.14 }, 0, 0.4, 0x6b6470),
    ]
  },
}

/** Paved, trodden or grown over, by what the map says of it. */
const groundOf = ({ grounds }: TownMap, width: number, depth: number) => {
  const wide = 10
  const step = 0.5
  const columns = Math.round((width + 2 * wide) / step)
  const rows = Math.round((depth + 2 * wide) / step)
  const areas = grounds.map(({ kind, area }) => ({ kind, ...areaOf(area) }))
  const ground = surface(
    columns,
    rows,
    (u, v) => [-wide + u * columns * step, 0, depth + wide - v * rows * step],
    (u, v) => {
      const x = -wide + (u * columns + 0.5) * step
      const z = depth + wide - (v * rows + 0.5) * step
      const on = areas.findLast(
        (each) =>
          x > each.x &&
          z > each.z &&
          x < each.x + each.width &&
          z < each.z + each.depth,
      )
      const [one, other] = GROUNDS[on?.kind ?? ""] ?? GRASS
      return mixed(one, other, mess(Math.round(x * 2) * 57 + Math.round(z * 2)))
    },
  )
  return ground
}

/** A pool of light on the ground, which is brightest in its middle. */
const poolAt = (x: number, z: number, far: number) => {
  const pool = new CircleGeometry(far, 28).rotateX(-Math.PI / 2)
  const { count } = pool.getAttribute("position")
  const colors = new Float32Array(count * 3)
  colors.set([1, 1, 1], 0)
  pool.setAttribute("color", new BufferAttribute(colors, 3))
  return pool.translate(x, 0.03, z)
}

export const createStreetScene = (
  map: TownMap,
  material: Material,
): ArenaScene => {
  const width = map.size.width / UNITS
  const depth = map.size.height / UNITS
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
  add(groundOf(map, width, depth), "ground", material, { receives: true })
  add(
    join(
      map.things.flatMap(({ kind, ...area }) => {
        const make = SHAPES[kind] ?? (isKnown(kind) ? MAKERS[kind] : null)
        return (make ?? boxed(0.9, 0x7b5530))(areaOf(area))
      }),
    ),
    "things",
  )
  const lamp = new MeshBasicMaterial()
  lamp.color.setRGB(...LAMP)
  const lamps = map.lamps.map(({ x, y, up }) => ({
    ...{ x: x / UNITS, z: y / UNITS, up },
  }))
  const door = areaOf(map.home.door)
  const inn = map.things.find(({ kind }) => kind === "inn")
  const front = inn ? areaOf(inn) : null
  add(
    join([
      ...lamps.map(({ x, z, up }) =>
        lump([x, up, z], [0.13, 0.18, 0.13], 0xffffff),
      ),
      // The door stands open, and there is light in most windows.
      ...(front
        ? [
            { x: door.x + door.width / 2 - 0.55, wide: 1.1, up: 0.1, tall: 2 },
            ...Array.from(
              { length: Math.floor(front.width / 2.4) },
              (_, i) => ({
                ...{ x: front.x + 0.8 + i * 2.4, wide: 0.9 },
                ...{ up: 1, tall: 1.2 },
              }),
            ).filter(
              ({ x }, i) =>
                Math.abs(x + 0.45 - door.x - door.width / 2) > 1.4 &&
                mess(i + 4) > 0.25,
            ),
          ].map(({ x, wide, up, tall }) =>
            block(
              { x, z: front.z + front.depth - 0.02, width: wide, depth: 0.05 },
              ...([up, tall, 0xffffff, 0] as const),
            ),
          )
        : []),
    ]),
    ...(["lamps", lamp, {}] as const),
  )
  add(
    join(
      lamps.flatMap(({ x, z, up }) => [
        post({ x, z }, 0.07, 0.05, 0, up - 0.18, IRON),
        post({ x, z }, 0.17, 0.06, up + 0.15, 0.12, IRON),
      ]),
    ),
    "irons",
  )
  const shine = new MeshBasicMaterial({
    ...{ vertexColors: true, transparent: true, depthWrite: false },
    blending: AdditiveBlending,
  })
  shine.color = new Color(0.11, 0.065, 0.025)
  add(
    join([
      ...lamps.map(({ x, z }) => poolAt(x, z, 3.4)),
      poolAt(door.x + door.width / 2, door.z + door.depth + 1, 4.6),
    ]),
    ...(["shine", shine, {}] as const),
  )

  const sky = new HemisphereLight(0x8fa6e0, 0x3a3448, 1.75)
  const moon = new DirectionalLight(0xc3d2ff, 2.4)
  moon.position
    .set(-9, 17, 5)
    .add(moon.target.position.set(width / 2, 0, depth / 2))
  moon.castShadow = true
  moon.shadow.mapSize.set(2048, 2048)
  const reach = Math.max(width, depth) * 0.6
  Object.assign(moon.shadow.camera, {
    ...{ left: -reach, right: reach, top: reach * 0.6, bottom: -reach * 0.6 },
    ...{ near: 1, far: 80 },
  })
  moon.shadow.bias = -0.0006
  moon.shadow.normalBias = 0.04
  const lights = lamps.map(({ x, z, up }) => {
    const light = new PointLight(0xffb45e, 15, 9, 1.6)
    light.position.set(x, up - 0.2, z + 0.3)
    return light
  })
  group.add(sky, moon, moon.target, ...lights)
  return {
    group,
    size: { width, depth },
    setPlain(isPlain) {
      moon.castShadow = !isPlain
    },
    dispose() {
      for (const shape of shapes) shape.dispose()
      for (const each of [lamp, shine]) each.dispose()
      moon.dispose()
    },
  }
}
