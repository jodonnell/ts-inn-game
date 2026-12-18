import type { BufferGeometry } from "three"
import { ball, block, join, post } from "./shapes"

/*
 * Plain rounded figures, about a tile wide, with their feet at the middle of
 * the floor and facing south.
 */

type Looks = Readonly<{
  coat: number
  trousers: number
  hair: number
  skin: number
}>

const SHOES = 0x3b2b2b
const EYES = 0x2c2430

const figure = ({ coat, trousers, hair, skin }: Looks) => [
  ...[-0.12, 0.12].flatMap((x) => [
    block({ x: x - 0.09, z: -0.12, width: 0.18, depth: 0.28 }, 0, 0.1, SHOES),
    post({ x, z: 0 }, 0.09, 0.11, 0.08, 0.3, trousers),
  ]),
  post({ x: 0, z: 0 }, 0.31, 0.23, 0.3, 0.52, coat),
  ball({ x: 0, z: 0 }, 0.82, 0.23, coat, 0.6),
  ball({ x: 0, z: 0 }, 1.16, 0.27, skin),
  // The back and top of the head
  ball({ x: 0, z: -0.06 }, 1.22, 0.275, hair),
  ...[-0.1, 0.1].map((x) => ball({ x, z: 0.245 }, 1.16, 0.035, EYES)),
  ball({ x: 0, z: 0.28 }, 1.09, 0.045, skin),
]

const armsAtTheSides = ({ coat, skin }: Looks) =>
  [-0.32, 0.32].flatMap((x) => [
    post({ x, z: 0.02 }, 0.085, 0.085, 0.42, 0.36, coat),
    ball({ x, z: 0.02 }, 0.78, 0.085, coat),
    ball({ x, z: 0.03 }, 0.38, 0.08, skin),
  ])

/** A manager in this colour of coat, with a moustache and a brass badge. */
const manager = (coat: number, trousers: number, hair: number) => {
  const looks = { coat, trousers, hair, skin: 0xf2c39b }
  const across = (width: number) => ({ x: -width / 2, width, depth: 0.06 })
  return join([
    ...figure(looks),
    ...armsAtTheSides(looks),
    block({ ...across(0.2), z: 0.25 }, 1.0, 0.05, hair),
    block({ ...across(0.13), z: 0.21 }, 0.62, 0.26, 0xfdf8ee),
    ball({ x: 0.15, z: 0.22 }, 0.72, 0.04, 0xf2c14e),
  ])
}

/** Soaked through: pale, in a grey raincoat, with their arms around them. */
const guest = () => {
  const looks = {
    ...{ coat: 0x8fa7ad, trousers: 0x4d5f68 },
    ...{ hair: 0x3a3536, skin: 0xe3d3cb },
  }
  return join([
    ...figure(looks),
    // The wet hem of the coat, and wet hair down the neck
    post({ x: 0, z: 0 }, 0.35, 0.32, 0.2, 0.16, 0x647d86),
    post({ x: 0, z: -0.12 }, 0.2, 0.2, 0.86, 0.3, looks.hair),
    block({ x: -0.34, z: 0.14, width: 0.6, depth: 0.16 }, 0.6, 0.14, 0x7e979e),
    block({ x: -0.26, z: 0.17, width: 0.6, depth: 0.16 }, 0.48, 0.14, 0x7e979e),
    ball({ x: 0.28, z: 0.24 }, 0.67, 0.07, looks.skin),
    ball({ x: -0.26, z: 0.27 }, 0.55, 0.07, looks.skin),
  ])
}

/** Water running off someone. It stays on them: none is on the floor. */
const drops = () =>
  join(
    [
      [0.3, 0.5, 0.2],
      [-0.33, 0.28, 0.16],
      [0.12, 0.24, 0.36],
      [-0.1, 0.4, 0.34],
      [0.36, 0.3, -0.05],
      [-0.28, 0.85, 0.1],
      [0.27, 0.92, 0.08],
      [0.14, 1.36, 0.16],
      [-0.2, 1.28, 0.16],
    ].map(([x, y, z]) => ball({ x, z }, y, 0.05, 0x8fd6ff, 1.5)),
  )

export type PeopleShapes = Readonly<{
  /** One for each player in turn. With more players, they start again. */
  managers: readonly BufferGeometry[]
  guest: BufferGeometry
  drops: BufferGeometry
}>

export const makePeopleShapes = (): PeopleShapes => ({
  managers: [
    manager(0x4b72bd, 0x3c5287, 0x4a3328),
    manager(0xc4473f, 0x54343a, 0x8a5a34),
  ],
  guest: guest(),
  drops: drops(),
})
