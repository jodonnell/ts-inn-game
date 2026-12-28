import { Group } from "three"
import type { Town, WholeState } from "@/src/game/sim/state"
import { areaOf } from "@/src/render/areas"
import type { MoreView, Stage } from "@/src/render/stage"
import { placesInLarder } from "@/src/render/supplies"
import {
  ball,
  block,
  glazed,
  join,
  spindle,
  varnished,
  type Area,
} from "@/src/shared/render/shapes"

/*
 * The food and the water that were brought home, on the larder in the supply closet: a crate for
 * each, so that one sees at a glance how long it lasts.
 */

const PINE = 0xb98a55
const [TIN, LABEL, GREENS, CRUST] = [0xc9ccc8, 0xb8402f, 0x6f9a48, 0xc98a45]
const [WATER, PAPER, CAP] = [0x86c3dc, 0xf3ead2, 0x2f6f96]

/** An open crate of slats, this high. */
const crate = ({ x, z, width, depth }: Area, high: number) => {
  const thin = 0.02
  const slat = (area: Area, bottom: number, height: number) =>
    varnished(block(area, bottom, height, PINE, 0))
  const low = 0.42 * high
  return [
    slat({ x, z, width, depth }, 0, thin),
    ...[0.03, high - low].flatMap((bottom) => [
      slat({ x, z: z + depth - thin, width, depth: thin }, bottom, low),
      slat({ x, z, width, depth: thin }, bottom, low),
      slat({ x, z, width: thin, depth }, bottom, low),
      slat({ x: x + width - thin, z, width: thin, depth }, bottom, low),
    ]),
  ]
}

/** Along the crate and across it, as shares of its size. */
const inside = (
  { x, z, width, depth }: Area,
  along: number,
  across: number,
) => ({ x: x + along * width, z: z + across * depth })

export const tin = (at: Readonly<{ x: number; z: number }>) => [
  glazed(
    spindle(
      at,
      [
        [0.055, 0.02],
        [0.055, 0.21],
        [0, 0.21],
      ],
      ...([TIN, 10] as const),
    ),
  ),
  spindle(
    at,
    [
      [0.057, 0.05],
      [0.057, 0.18],
    ],
    ...([LABEL, 10] as const),
  ),
]

export const food = (area: Area) =>
  join([
    ...crate(area, 0.17),
    ...tin(inside(area, 0.22, 0.7)),
    ...tin(inside(area, 0.22, 0.3)),
    ball(inside(area, 0.52, 0.65), 0.15, 0.075, GREENS, 0.9),
    // A loaf that sticks out at the back
    ball({ x: 0, z: 0 }, 0, 0.06, CRUST)
      .scale(1, 2, 0.9)
      .rotateZ(-0.35)
      .translate(area.x + 0.78 * area.width, 0.17, area.z + 0.4 * area.depth),
  ])

const bottle = (at: Readonly<{ x: number; z: number }>) => [
  glazed(
    spindle(
      at,
      [
        ...([
          [0.05, 0.02],
          [0.05, 0.2],
        ] as const),
        ...([
          [0.02, 0.25],
          [0.02, 0.27],
        ] as const),
      ],
      ...([WATER, 10] as const),
    ),
  ),
  spindle(
    at,
    [
      [0.052, 0.12],
      [0.052, 0.18],
    ],
    ...([PAPER, 10] as const),
  ),
  spindle(
    at,
    [
      [0.024, 0.265],
      [0.024, 0.295],
      [0, 0.295],
    ],
    ...([CAP, 8] as const),
  ),
]

const water = (area: Area) =>
  join([
    ...crate(area, 0.13),
    ...[0.2, 0.5, 0.8].flatMap((along) =>
      [0.28, 0.72].flatMap((across) => bottle(inside(area, along, across))),
    ),
  ])

const KINDS = [
  { what: "food", half: 0, draw: food },
  { what: "water", half: 1, draw: water },
] as const

/** How many stand there: an open one too, but not what somebody has in hand. */
const boxesOf = (
  { stock, opened = 0, openedWater = 0, breakfast }: Town,
  what: "food" | "water",
): number =>
  what === "water"
    ? stock.water + (openedWater > 0 ? 1 : 0)
    : stock.food + (opened > 0 ? 1 : 0) - (breakfast?.carries ? 1 : 0)

export const createLarderView = ({
  world,
  config,
  meshOf,
}: Stage): MoreView => {
  const group = new Group()
  const [room, shelves] =
    Object.entries(world.rooms)
      .map(
        ([name, { furniture }]) =>
          [name, furniture.find(({ kind }) => kind === "larder")] as const,
      )
      .find(([, piece]) => piece) ?? []
  const stock = KINDS.map(({ what, half, draw }) => ({
    what,
    crates: (shelves ? placesInLarder(areaOf(shelves, config), half) : []).map(
      ({ area, bottom }, i) =>
        meshOf(
          draw(area).translate(0, bottom, 0),
          `${what} in the larder, ${i + 1}`,
        ),
    ),
  }))
  group.add(...stock.flatMap(({ crates }) => crates))
  return {
    mesh: group,
    show({ town }: WholeState, shown: readonly string[]) {
      group.visible = room !== undefined && shown.includes(room)
      for (const { what, crates } of stock)
        crates.forEach((crate, i) => {
          crate.visible = i < (town ? boxesOf(town, what) : 0)
        })
    },
  }
}
