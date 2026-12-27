import { isInPiece } from "@/src/outside/town/sim/map/places"
import type { Plan } from "@/src/outside/town/sim/map/plan"
import { mixed } from "@/src/shared/render/shapes"
import { COLORFUL, mess, PAINT, pick, type Tools } from "./building"
import type { Vec } from "./mason"

/* What grows between the firs, and what lies about on the road. All of it is only to look at. */

type Spot = Readonly<{ x: number; z: number; seed: number }>
type Known = Pick<Plan, "ground" | "houses" | "things" | "size" | "solids">

/** Every so many tiles there may be a fern. */
const APART = 2.1

/** Where ferns grow: in all of the forest, where nothing else is. */
export const fernsIn = ({
  ground,
  houses,
  things,
  size,
  solids,
}: Known): readonly Spot[] => {
  const taken = [
    ...ground.filter(({ is }) => is !== "moss" && is !== "grass"),
    ...houses,
    ...solids,
    ...things,
  ]
  const [columns, lines] = [size.width, size.depth].map((far) =>
    Math.floor(far / APART),
  )
  return Array.from({ length: columns * lines }, (_, seed): Spot => {
    const [column, line] = [seed % columns, Math.floor(seed / columns)]
    return {
      x: (column + mess(seed)) * APART,
      z: (line + mess(seed + 4000)) * APART,
      seed,
    }
  }).filter(
    ({ x, z, seed }) =>
      mess(seed + 900) > 0.42 &&
      !taken.some((each) => isInPiece(each, { x, y: z })),
  )
}

/** Leaves that bend out from one spot, and now and then a mushroom beside it. */
export const fern = ({ m }: Pick<Tools, "m">, { x, z, seed }: Spot) => {
  const many = 6 + Math.floor(mess(seed + 1) * 4)
  const size = 0.75 + mess(seed + 2) * 0.6
  m.with({ layer: "needles", gloss: 0 }, () => {
    for (let i = 0; i < many; i += 1) {
      const way = (i / many) * Math.PI * 2 + mess(seed + i)
      const long = (0.46 + mess(seed + i * 3) * 0.27) * size
      const [dx, dz] = [Math.cos(way), Math.sin(way)]
      const at = (far: number, up: number, side: number): Vec => [
        x + dx * far * long - dz * side,
        up * size,
        z + dz * far * long + dx * side,
      ]
      const color = mixed(0x35603a, 0x5d8a48, mess(seed + i * 7))
      const [dark, light] = [
        mixed(color, 0x10201a, 0.45),
        mixed(color, 0x9ab870, 0.25),
      ]
      // Up from the middle and down again at its end, a leaf on both sides of its rib
      const rib = [
        at(0.03, 0.03, 0),
        at(0.6, 0.31, 0),
        at(1.2, 0.13, 0),
      ] as const
      const wide = 0.17 * size
      for (const side of [1, -1]) {
        const near = at(0.16, 0.08, side * wide * 0.5)
        const out = at(0.62, 0.25, side * wide)
        const half = (
          four: readonly [Vec, Vec, Vec, Vec],
          colors: readonly [number, number, number, number],
          frays: readonly [number, number, number, number],
        ) => {
          const turn = <A>([a, b, c, d]: readonly [A, A, A, A]) =>
            side > 0 ? ([a, b, c, d] as const) : ([d, c, b, a] as const)
          m.patch(turn(four), turn(colors), undefined, undefined, turn(frays))
        }
        half(
          [rib[0], near, out, rib[1]],
          [dark, dark, light, color],
          [0, 0.9, 1, 0],
        )
        half(
          [rib[1], out, rib[2], rib[2]],
          [color, light, light, light],
          [0, 1, 0.8, 0.8],
        )
      }
    }
  })
  if (mess(seed + 6) < 0.84) return
  for (const by of [0, 1]) {
    const [px, pz] = [x + 0.42 + by * 0.13, z + 0.3 - by * 0.16]
    m.post([px, 0, pz], 0.025, 0.12, 0xe4dac4, { sides: 5 })
    m.ball([px, 0.12, pz], [0.075, 0.05, 0.075], 0xb8442e, 8, 5)
  }
}

export type Left = Spot & Readonly<{ kind: "crack" | "paper" | "can" | "twig" }>
const KINDS = ["crack", "crack", "twig", "twig", "paper", "can"] as const

/** What is left on the highway, by those who drove on, and by the firs. */
export const leftOnRoad = ({
  places,
  lakeside,
}: Pick<Plan, "places" | "lakeside">): readonly Left[] => {
  const { area } = places.find(({ id }) => id === "highway")!
  return Array.from({ length: 64 }, (_, seed) => ({
    kind: KINDS[seed % KINDS.length],
    x: area.x + ((seed + mess(seed + 50)) / 64) * area.width,
    z: lakeside.y + 1.8 + mess(seed + 70) * 7.2,
    seed,
  }))
}

export const layOnRoad = ({ m }: Tools, { kind, x, z, seed }: Left) => {
  const way = mess(seed + 3) * Math.PI * 2
  if (kind === "crack") {
    // It goes on this way and that, and has weeds in it.
    let at: readonly [number, number] = [x, z]
    for (let i = 0; i < 6; i += 1) {
      const angle = way + (mess(seed + i * 5) - 0.5) * 1.7
      const long = 0.3 + mess(seed + i) * 0.4
      const to = [
        at[0] + Math.cos(angle) * long,
        at[1] + Math.sin(angle) * long,
      ] as const
      m.with({ layer: "plain" }, () =>
        m.lying(
          [(at[0] + to[0]) / 2, 0.013, (at[1] + to[1]) / 2],
          [long + 0.03, 0.045 - i * 0.004],
          0x23242e,
          (-angle * 2) / Math.PI,
        ),
      )
      if (mess(seed + i + 30) > 0.6)
        for (const by of [-0.05, 0.05])
          m.flap(
            [to[0] + by, 0, to[1] + 0.03],
            [to[0] + by + 0.04, 0, to[1] - 0.03],
            [to[0] + by * 2.5, 0.14 + mess(seed + i) * 0.1, to[1]],
            0x6a8a4a,
          )
      at = to
    }
  } else if (kind === "paper")
    m.lying([x, 0.016, z], [0.24, 0.17], 0xc9c4b4, way)
  else if (kind === "can")
    m.with({ gloss: 1 }, () =>
      m.rod(
        [
          [x, 0.05, z],
          [x + Math.cos(way) * 0.13, 0.05, z + Math.sin(way) * 0.13],
        ],
        0.045,
        pick(COLORFUL, seed),
        7,
      ),
    )
  else
    m.rod(
      [
        [x, 0.03, z],
        [x + Math.cos(way) * 0.35, 0.05, z + Math.sin(way) * 0.35],
        [x + Math.cos(way + 0.3) * 0.7, 0.03, z + Math.sin(way + 0.3) * 0.7],
      ],
      0.025,
      PAINT.bark,
      4,
    )
}

/** The rubber that a truck leaves which brakes too late, from there to where it stands. */
export const skidMarks = (
  { m }: Pick<Tools, "m">,
  from: Readonly<{ x: number; z: number }>,
  to: Readonly<{ x: number; z: number }>,
) => {
  const steps = 22
  const at = (i: number, by: number) => {
    const t = i / steps
    return [
      from.x + (to.x - from.x) * t,
      from.z + (to.z - from.z) * t * t * t + by * (1 - 0.3 * t),
    ] as const
  }
  m.with({ layer: "asphalt" }, () => {
    for (const by of [-0.8, 0.8])
      for (let i = 0; i < steps; i += 1) {
        const [[x, z], [nx, nz]] = [at(i, by), at(i + 1, by)]
        const long = Math.hypot(nx - x, nz - z)
        m.lying(
          [(x + nx) / 2, 0.014, (z + nz) / 2],
          [long + 0.04, 0.24],
          mixed(0x43454f, 0x282932, i / steps),
          (-Math.atan2(nz - z, nx - x) * 2) / Math.PI,
        )
      }
  })
}
