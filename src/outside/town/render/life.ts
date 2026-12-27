import {
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
  Euler,
  type Material,
} from "three"
import { HOUSES, houseOf } from "@/src/outside/town/sim/map/houses"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import { cabinOf, carouselOf, wheelOf } from "./bigThings"
import { mess, PAINT, type Tools } from "./building"
import { partsOf } from "./houses"
import { createMason, type Mason } from "./mason"

/* All that moves in the town by itself. Nothing of it is of any matter to the rules. */

const catOf = (m: Mason, color: number, light: number) => {
  m.ball([0, 0.13, -0.05], [0.12, 0.14, 0.17], color, 8, 6)
  m.ball([0, 0.2, 0.08], [0.08, 0.13, 0.08], color, 7, 5)
  m.ball([0, 0.36, 0.12], [0.1, 0.085, 0.09], color, 8, 6)
  for (const x of [-0.06, 0.06]) {
    m.flap(
      [x - 0.035, 0.42, 0.12],
      [x + 0.035, 0.42, 0.12],
      [x * 1.25, 0.51, 0.12],
      color,
    )
    m.flap(
      [x + 0.035, 0.42, 0.115],
      [x - 0.035, 0.42, 0.115],
      [x * 1.25, 0.51, 0.115],
      color,
    )
    m.with({ glow: 2.4 }, () =>
      m.ball([x * 0.7, 0.375, 0.195], [0.02, 0.022, 0.012], 0xd8ff7a, 6, 4),
    )
    m.ball([x * 0.8, 0.03, 0.12], [0.035, 0.035, 0.06], light, 6, 4)
  }
  m.rod(
    [
      [0, 0.04, -0.18],
      [0.14, 0.03, -0.24],
      [0.24, 0.05, -0.12],
    ],
    0.028,
    color,
    5,
  )
}
const batOf = (m: Mason) => {
  m.ball([0, 0, 0], [0.05, 0.045, 0.09], 0x6a5a8a, 6, 4)
  for (const side of [-1, 1])
    for (const turn of [0, 1]) {
      const [a, b, c, d] = [
        [0, 0, -0.07],
        [side * 0.2, 0.13, -0.09],
        [side * 0.36, 0.05, 0.03],
        [0, 0, 0.07],
      ] as const
      m.patch(turn ? [a, b, c, d] : [d, c, b, a], 0x5a4c78)
    }
}
const paperOf = (m: Mason) => {
  const [w, d] = [0.17, 0.12]
  m.patch(
    [
      [-w, 0, d],
      [w, 0.03, d],
      [w, 0, -d],
      [-w, 0.04, -d],
    ],
    0xf0ead8,
  )
  m.patch(
    [
      [-w, 0.04, -d],
      [w, 0, -d],
      [w, 0.03, d],
      [-w, 0, d],
    ],
    0xd8d2c4,
  )
}
const dogOf = (m: Mason) => {
  const color = 0xb0713c
  m.ball([0, 0.4, 0], [0.17, 0.17, 0.34], color, 9, 6)
  m.ball([0, 0.42, 0.14], [0.17, 0.18, 0.18], PAINT.cream, 8, 6)
  m.ball([0, 0.64, 0.36], [0.14, 0.13, 0.15], color, 8, 6)
  m.ball([0, 0.59, 0.5], [0.075, 0.065, 0.1], PAINT.cream, 7, 5)
  m.ball([0, 0.62, 0.59], [0.03, 0.025, 0.02], PAINT.dark, 5, 4)
  for (const x of [-1, 1]) {
    m.ball([x * 0.13, 0.63, 0.33], [0.035, 0.1, 0.06], 0x7a4a28, 6, 5)
    m.ball([x * 0.055, 0.68, 0.49], [0.018, 0.02, 0.012], PAINT.dark, 5, 4)
    for (const z of [-0.2, 0.2])
      m.post([x * 0.09, 0, z], 0.045, 0.34, color, { sides: 6 })
  }
  m.rod(
    [
      [0, 0.48, -0.3],
      [0, 0.66, -0.42],
      [0, 0.78, -0.38],
    ],
    0.035,
    color,
    5,
  )
}

/** Where cats sit: on walls, cars and bins, and most of them on one roof, over the fish. */
const CATS: readonly (readonly [
  x: number,
  y: number,
  z: number,
  roof?: true,
])[] = [
  ...([
    [39.7, 0.72, 88],
    [22.6, 0.72, 84.6],
    [83, 0.94, 69.6],
    [98, 1.12, 84.1],
    [66, 0.72, 86.5],
    [80.9, 1.34, 79.1],
  ] as const),
  ...([
    [95.6, 2.05, 55.4],
    [57.4, 0.94, 43.4],
    [90, 0.72, 86.5],
    [47.6, 2.4, 82.4],
    [13.3, 0.86, 53.8],
    [34.8, 0.12, 97.6],
  ] as const),
  ...([
    [45.6, 4.72, 57, true],
    [44.6, 4.72, 58.2, true],
    [46.2, 4.72, 58.8, true],
    [43.8, 4.72, 59.6, true],
    [45.2, 4.72, 60, true],
  ] as const),
]
/** Lamps that bats go round, and how wide. */
const BATS = [
  ...([
    [88.8, 79.2],
    [56.2, 63.6],
    [41.6, 73.8],
    [57.8, 97.2],
    [30.6, 96.2],
    [28.2, 83.6],
  ] as const),
  ...([
    [70.2, 52.2],
    [104.5, 58.2],
    [90.6, 89],
    [94.2, 20.6],
    [31.2, 22.4],
    [48.5, 34.2],
  ] as const),
]
const PAPERS = 16
const YARD_OF_DOG = { from: 94.2, to: 102, z: 60.7 }

export type Moment = Readonly<{
  /** In seconds, and how many of them have gone by since the last picture. */
  time: number
  passed: number
  /** How strong the wind is, about 1. */
  wind: number
  /** From 0 at night to 1 by day. */
  day: number
  /** What the picture is of, and where players are, in tiles. */
  middle: Readonly<{ x: number; z: number }>
  players: readonly Readonly<{ x: number; z: number }>[]
  /** How much each part of the houses is gone. */
  gone: Float32Array
}>
/** What of it is heard, and where. */
export type Heard = Readonly<{
  what: "bark" | "bang" | "ring"
  x: number
  z: number
}>

export type Life = Readonly<{
  group: Group
  show: (moment: Moment) => void
  dispose: () => void
}>

export const createLife = (
  material: Material,
  toolsOf: (m: Mason) => Tools,
  hears: (heard: Heard) => void,
): Life => {
  const group = new Group()
  const shapes: { dispose: () => void }[] = []
  const shapeOf = (make: (tools: Tools) => void) => {
    const m = createMason({ isWhole: true })
    make(toolsOf(m))
    const shape = m.finish()!
    shapes.push(shape)
    return shape
  }
  const meshOf = (make: (tools: Tools) => void, casts = true) => {
    const mesh = new Mesh(shapeOf(make), material)
    mesh.castShadow = casts
    group.add(mesh)
    return mesh
  }
  const many = (count: number, make: (tools: Tools) => void) => {
    const mesh = new InstancedMesh(shapeOf(make), material, count)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    // They are all over the town, or go with the picture.
    mesh.frustumCulled = false
    shapes.push(mesh)
    group.add(mesh)
    return mesh
  }
  // The fair goes on without anybody.
  const wheel = meshOf((tools) => wheelOf(tools, 5.1))
  wheel.position.set(111, 6.4, 6.2)
  const cabins = [0xd8584a, 0x4a78b0, 0xe9b949, 0x3f9c96].map((color) =>
    many(3, (tools) => cabinOf(tools, color)),
  )
  const carousel = meshOf((tools) => carouselOf(tools, 2.7))
  carousel.position.set(99, 0, 14)
  const loose = houseOf("narrowHouse")
  const { near } = partsOf(HOUSES.indexOf(loose))
  const shutter = meshOf(({ m }) =>
    m.with({ layer: "planks", house: near }, () =>
      m.box([0.21, 0, 0], [0.42, 1.2, 0.05], 0x3c6f8c, { soft: 0.02 }),
    ),
  )
  shutter.position.set(loose.x + 2.06, 2.82, loose.y + loose.depth + 0.06)
  const dog = meshOf(({ m }) => dogOf(m))
  const cats = [
    many(CATS.length, ({ m }) => catOf(m, 0x4a4560, 0xe8e0e8)),
    many(CATS.length, ({ m }) => catOf(m, 0xd8803c, 0xf8e8d0)),
  ]
  const bats = many(BATS.length * 2, ({ m }) => batOf(m))
  const papers = many(PAPERS, ({ m }) => paperOf(m))

  const place = new Matrix4()
  const [at, turned, size] = [new Vector3(), new Quaternion(), new Vector3()]
  const angles = new Euler()
  const put = (
    mesh: InstancedMesh,
    i: number,
    [x, y, z]: readonly [number, number, number],
    [rx, ry, rz]: readonly [number, number, number],
    [sx, sy, sz]: readonly [number, number, number],
  ) =>
    mesh.setMatrixAt(
      i,
      place.compose(
        at.set(x, y, z),
        turned.setFromEuler(angles.set(rx, ry, rz)),
        size.set(sx, sy, sz),
      ),
    )

  const looks = CATS.map(([x, , z]) => mess(x + z) * 6)
  const dogIs = { x: 98, way: 0, barked: 0 }
  let banged = 0
  let rang = 0
  const nearest = (x: number, z: number, players: Moment["players"]) => {
    let best: Moment["players"][number] | null = null
    let far = Infinity
    for (const each of players) {
      const own = Math.hypot(each.x - x, each.z - z)
      if (own < far) [best, far] = [each, own]
    }
    return { best, far }
  }

  return {
    group,
    show({ time, passed, wind, middle, players, gone }: Moment) {
      const turn = time * 0.09
      wheel.rotation.z = -turn
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * 2 * Math.PI + turn
        const sway = Math.sin(time * 1.1 + i) * 0.05
        put(
          cabins[i % 4],
          Math.floor(i / 4),
          [111 + Math.sin(a) * 5.1, 6.4 + Math.cos(a) * 5.1, 6.2],
          [0, 0, sway],
          [1, 1, 1],
        )
      }
      for (const each of cabins) each.instanceMatrix.needsUpdate = true
      carousel.rotation.y = time * 0.28

      // The shutter bangs in gusts.
      const gust = Math.sin(time * 0.7) + Math.sin(time * 1.9 + 2) * 0.6
      const open =
        gust * wind > 0.75
          ? Math.abs(Math.sin(time * 5.2))
          : 0.1 + 0.05 * Math.sin(time)
      shutter.rotation.y = -open * 2.1
      if (open > 0.985 && time - banged > 0.5) {
        banged = time
        hears({ what: "bang", x: shutter.position.x, z: shutter.position.z })
      }

      CATS.forEach(([x, y, z, isOnRoof], i) => {
        const { best, far } = nearest(x, z, players)
        // It looks at who comes, and otherwise at nothing, for long.
        const to =
          best && far < 7
            ? Math.atan2(best.x - x, best.z - z)
            : 0.8 + Math.sin(time * 0.11 + i * 5) * 1.4
        const off = Math.atan2(Math.sin(to - looks[i]), Math.cos(to - looks[i]))
        looks[i] += off * Math.min(1, passed * 5)
        const isThere =
          !isOnRoof ||
          gone[partsOf(HOUSES.indexOf(houseOf("hardware"))).near] < 0.4
        const breath = 1 + Math.sin(time * 2 + i) * 0.015
        cats.forEach((mesh, color) => {
          const by = isThere && (i % 3 === 0) === (color === 1) ? 1.15 : 0
          put(mesh, i, [x, y, z], [0, looks[i], 0], [by, by * breath, by])
        })
      })
      for (const each of cats) each.instanceMatrix.needsUpdate = true

      BATS.forEach(([x, z], i) => {
        for (const by of [0, 1]) {
          const a = time * (1.5 + mess(i + by) * 0.8) * (by ? -1 : 1) + i * 2
          const wide = 1.1 + 0.7 * Math.sin(time * 0.7 + i + by * 2)
          const flap = Math.sin(time * 19 + i * 3 + by)
          put(
            bats,
            i * 2 + by,
            [
              x + Math.sin(a) * wide,
              3 + 0.4 * Math.sin(time * 1.3 + i),
              z + Math.cos(a) * wide * 0.8,
            ],
            [0, a + (by ? -Math.PI / 2 : Math.PI / 2), 0],
            [1.1, flap * 1.4, 1.1],
          )
        }
      })
      bats.instanceMatrix.needsUpdate = true

      // The same papers go by wherever one looks.
      const wide = 26
      for (let i = 0; i < PAPERS; i += 1) {
        const own = mess(i * 7)
        const wrap = (value: number, about: number) =>
          about + ((((value - about) % wide) + wide * 1.5) % wide) - wide / 2
        const hop = Math.max(0, Math.sin(time * (0.5 + own * 0.4) + i * 2))
        const gone =
          time * (0.5 + own * 0.5) + Math.sin(time * 0.5 + i * 2) * 0.8
        const x = wrap(own * 90 + gone * 1.1, middle.x)
        const z = wrap(mess(i + 60) * 90 + gone * 0.7, middle.z)
        const isIn = HOUSES.some((house) => isInPiece(house, { x, y: z }))
        const by = isIn ? 0 : 1
        put(
          papers,
          i,
          [x, 0.03 + hop * hop * 0.7, z],
          [hop * 3 * Math.sin(i), time * hop * 0.6 + i, hop * 4 * own],
          [by, by, by],
        )
      }
      papers.instanceMatrix.needsUpdate = true

      const { best, far } = nearest(dogIs.x, YARD_OF_DOG.z, players)
      const isAwake = best !== null && far < 9 && best.z > 60
      const goal = isAwake
        ? Math.max(YARD_OF_DOG.from, Math.min(YARD_OF_DOG.to, best.x))
        : 98
      const step =
        Math.max(-1, Math.min(1, (goal - dogIs.x) * 2)) * passed * 4.4
      dogIs.x += step
      const runs = Math.min(1, Math.abs(step) / Math.max(0.001, passed) / 2)
      const to =
        runs > 0.2
          ? Math.sign(step) * (Math.PI / 2)
          : isAwake
            ? Math.atan2(best.x - dogIs.x, best.z - YARD_OF_DOG.z)
            : 0.5
      dogIs.way +=
        Math.atan2(Math.sin(to - dogIs.way), Math.cos(to - dogIs.way)) *
        Math.min(1, passed * 9)
      const barks = isAwake && far < 7
      const jump =
        runs > 0.2
          ? Math.abs(Math.sin(time * 13)) * 0.14
          : barks
            ? Math.max(0, Math.sin(time * 8)) * 0.16
            : 0
      dog.position.set(dogIs.x, jump, YARD_OF_DOG.z)
      dog.rotation.set(barks ? -jump : 0, dogIs.way, 0)
      if (barks && time - dogIs.barked > 1.3 + mess(Math.floor(time)) * 2) {
        dogIs.barked = time
        hears({ what: "bark", x: dogIs.x, z: YARD_OF_DOG.z })
      }
      // The phone rings when somebody is near, and never when one gets there.
      const phone = nearest(62.5, 74.5, players).far
      if (phone < 12 && phone > 1.8 && time - rang > 6) {
        rang = time
        hears({ what: "ring", x: 62.5, z: 74.5 })
      }
    },
    dispose() {
      for (const each of shapes) each.dispose()
    },
  }
}
