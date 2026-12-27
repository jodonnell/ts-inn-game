import { isInPiece } from "@/src/outside/town/sim/map/places"
import type { Plan } from "@/src/outside/town/sim/map/plan"
import { mixed } from "@/src/shared/render/shapes"
import { COLORFUL, mess, PAINT, pick, type Tools } from "./building"
import type { Vec } from "./mason"

/* What grows between the firs, and what lies about on the road. All of it is only to look at. */

type Spot = Readonly<{ x: number; z: number; seed: number }>
type Known = Pick<Plan, "ground" | "houses" | "things" | "size" | "places">

/** Every so many tiles there may be a fern. */
const APART = 2.1

const highwayIn = (places: Plan["places"]) =>
  places.find(({ id }) => id === "highway")!.area

/** Where ferns grow: in the forest north of the highway, where nothing else is. */
export const fernsIn = ({
  ground,
  houses,
  things,
  size,
  places,
}: Known): readonly Spot[] => {
  const north = highwayIn(places).y
  const taken = [
    ...ground.filter(({ is }) => is !== "moss" && is !== "grass"),
    ...houses,
    ...things,
  ]
  const [columns, lines] = [size.width, north].map((far) =>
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
  for (let i = 0; i < many; i += 1) {
    const way = (i / many) * Math.PI * 2 + mess(seed + i)
    const long = (0.4 + mess(seed + i * 3) * 0.25) * size
    const [dx, dz] = [Math.cos(way), Math.sin(way)]
    const at = (far: number, up: number, side: number): Vec => [
      x + dx * far - dz * side,
      up * size,
      z + dz * far + dx * side,
    ]
    const color = mixed(0x35603a, 0x5d8a48, mess(seed + i * 7))
    // Up from the middle, and then down again at its end
    m.patch(
      [
        at(0.02, 0.03, 0.02),
        at(long * 0.6, 0.3, 0.09),
        at(long * 0.6, 0.3, -0.09),
        at(0.02, 0.03, -0.02),
      ],
      color,
    )
    m.flap(
      at(long * 0.6, 0.3, 0.09),
      at(long * 1.15, 0.16, 0),
      at(long * 0.6, 0.3, -0.09),
      mixed(color, 0x7aa05a, 0.25),
    )
  }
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
}: Pick<Plan, "places">): readonly Left[] => {
  const area = highwayIn(places)
  return Array.from({ length: 64 }, (_, seed) => ({
    kind: KINDS[seed % KINDS.length],
    x: area.x + ((seed + mess(seed + 50)) / 64) * area.width,
    z: area.y + (0.08 + mess(seed + 70) * 0.84) * area.depth,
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
