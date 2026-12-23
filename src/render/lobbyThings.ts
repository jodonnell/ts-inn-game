import type { BufferGeometry } from "three"
import { middleOf } from "./areas"
import { chair } from "./seats"
import {
  ball,
  block,
  BRASS,
  cover,
  polished,
  rod,
  spindle,
  surface,
  varnished,
  WALNUT,
  type Area,
} from "./shapes"

/*
 * What stands along the walls of the lobby: a table to play at, and a stand for
 * coats and umbrellas.
 */

type Spot = Readonly<{ x: number; z: number }>

/** A rolled one that stands on this spot and leans a little. */
export const umbrella = (
  spot: Spot,
  lean: number,
  way: number,
  color: number,
  handle: number,
) =>
  [
    cover(
      spindle(
        { x: 0, z: 0 },
        [
          [0.03, 0.1],
          [0.055, 0.35],
          [0.06, 0.55],
          [0.02, 0.72],
        ],
        color,
        8,
      ),
      "plain",
      0.3,
    ),
    varnished(
      rod(
        [
          [0, 0.7, 0],
          [0, 0.92, 0],
          [0.035, 0.97, 0],
          [0.07, 0.92, 0],
        ],
        0.016,
        handle,
        8,
      ),
    ),
  ].map((shape) =>
    shape.rotateZ(lean).rotateY(way).translate(spot.x, 0.03, spot.z),
  )

const BOARD = { squares: 6, size: 0.075, light: 0xf0dcae, dark: 0x6b3326 }

/** How high the chairs at the games table are, as a share of any other. */
const LOW_CHAIR = 0.78

/** A round table with a game on it, and a chair at its north and its south. */
export const games = (area: Area): BufferGeometry[] => {
  const { x, z } = middleOf(area)
  const top = 0.64
  const seat = { ...area, depth: area.width }
  const south = { ...seat, z: area.z + area.depth - area.width }
  const { squares, size, light, dark } = BOARD
  const start = (-squares * size) / 2
  const man = (right: number, down: number, tall: number, color: number) =>
    cover(
      spindle(
        {
          x: x + start + (right + 0.5) * size,
          z: z + start + (down + 0.5) * size,
        },
        [
          [0.03, top + 0.012],
          [0.028, top + 0.03],
          [0.013, top + 0.05],
          [0.022, top + tall],
          [0, top + tall + 0.018],
        ],
        ...([color, 7] as const),
      ),
      ...(["plain", 0.8] as const),
    )
  /** Lower than others, for people to have their feet on the floor. */
  const low = (area: Area) =>
    chair(area).map((shape) => shape.scale(1, LOW_CHAIR, 1))
  return [
    // Both look at the board.
    ...low(seat).map((shape) =>
      shape
        .translate(-x, 0, -middleOf(seat).z)
        .rotateY(Math.PI)
        .translate(x, 0, middleOf(seat).z),
    ),
    ...low(south),
    varnished(
      spindle(
        { x, z },
        [
          [0, 0],
          [0.2, 0],
          [0.2, 0.03],
          [0.07, 0.09],
          [0.045, 0.18],
          [0.07, 0.3],
          [0.04, 0.42],
          [0.09, top - 0.05],
        ],
        ...([WALNUT.dark, 14] as const),
      ),
      true,
    ),
    varnished(
      spindle(
        { x, z },
        [
          [0, top - 0.05],
          [0.39, top - 0.05],
          [0.42, top - 0.025],
          [0.4, top],
          [0, top],
        ],
        ...([WALNUT.front, 28] as const),
      ),
    ),
    ...Array.from({ length: squares ** 2 }, (_, i) => {
      const [right, down] = [i % squares, Math.floor(i / squares)]
      return block(
        {
          ...{ x: x + start + right * size, z: z + start + down * size },
          ...{ width: size, depth: size },
        },
        ...([top, 0.012, (right + down) % 2 ? dark : light, 0] as const),
      )
    }),
    ...(
      [
        [1, 0, 0.1],
        [2, 0, 0.13],
        [4, 1, 0.07],
        [3, 2, 0.07],
      ] as const
    ).map(([right, down, tall]) => man(right, down, tall, 0x2d211d)),
    ...(
      [
        [2, 5, 0.13],
        [4, 5, 0.1],
        [1, 4, 0.07],
        [2, 3, 0.07],
      ] as const
    ).map(([right, down, tall]) => man(right, down, tall, 0xfbf3df)),
  ]
}

type Cloth = Readonly<{ body: number; trim: number; fold: number }>
const BLUE: Cloth = { body: 0x3f7796, trim: 0x24465c, fold: 0x2a5570 }
const RED: Cloth = { body: 0xa84a42, trim: 0x5d2a2c, fold: 0x7c302f }

/** To the camera, as an angle from the east to the south. */
const AHEAD = Math.PI / 4

/** On a hook: round its shoulders, with folds that open towards its hem. */
const coat = (
  { x, z }: Spot,
  [hem, hook]: readonly [number, number],
  { body, trim, fold }: Cloth,
) => [
  surface(
    ...([16, 7] as const),
    (u, v) => {
      const way = AHEAD - 2 * Math.PI * (u - 0.5)
      const down = 1 - v
      const wide = 0.02 + 0.095 * Math.min(1, down * 7) + 0.045 * down
      const out = wide * (1 + 0.14 * down * Math.cos(6 * way))
      return [
        x + out * Math.cos(way),
        // Flat across its shoulders
        hook - down ** 1.6 * (hook - hem),
        z + out * Math.sin(way),
      ]
    },
    // The lining at its neck, and where it opens down its front
    (u, v) => (v > 0.85 ? trim : Math.abs(u - 0.53) < 0.03 ? fold : body),
  ),
  ...[-1, 1].map((side) => {
    const way = AHEAD + side * 1.35
    const [east, south] = [Math.cos(way), Math.sin(way)]
    const at = (out: number, height: number) =>
      [x + out * east, height, z + out * south] as const
    return rod(
      [at(0.08, hook - 0.1), at(0.145, hook - 0.24), at(0.15, hem + 0.2)],
      ...([0.036, body, 6] as const),
    )
  }),
]

/** With coats on its hooks, and umbrellas in the ring at its foot. */
export const coatStand = (area: Area): BufferGeometry[] => {
  const spot = middleOf(area)
  const { x, z } = spot
  const top = 1.55
  const ring = (height: number, radius: number) =>
    polished(
      rod(
        Array.from({ length: 17 }, (_, i) => {
          const way = (i / 16) * 2 * Math.PI
          return [
            x + radius * Math.cos(way),
            height,
            z + radius * Math.sin(way),
          ] as const
        }),
        ...([0.014, BRASS, 20] as const),
      ),
    )
  const ways = [-0.75, 0.8, 2.35, 3.9]
  /** This far from the pole, that way round from the east to the south. */
  const beside = (way: number, out: number): Spot => ({
    ...{ x: x + out * Math.cos(way), z: z + out * Math.sin(way) },
  })
  return [
    varnished(
      spindle(
        spot,
        [
          [0, 0],
          [0.27, 0],
          [0.28, 0.04],
          [0.25, 0.06],
          [0.06, 0.08],
          [0.035, 0.2],
          [0.028, 1.2],
          [0.045, 1.3],
          [0.028, top - 0.05],
          [0.028, top - 0.02],
        ],
        ...([WALNUT.body, 16] as const),
      ),
      true,
    ),
    varnished(ball(spot, top, 0.045, WALNUT.front)),
    ring(0.42, 0.22),
    ...ways.map((way) => {
      const [near, far] = [beside(way, 0.1), beside(way, 0.17)]
      return polished(
        rod(
          [
            [x, 1.25, z],
            [near.x, 1.25, near.z],
            [far.x, 1.34, far.z],
          ],
          ...([0.014, BRASS, 5] as const),
        ),
      )
    }),
    ...coat(beside(ways[0], 0.18), [0.68, 1.3], BLUE),
    ...coat(beside(ways[2], 0.18), [0.62, 1.31], RED),
    // In front, and not under the coats, where they would look like legs
    ...umbrella(beside(1.5, 0.14), 0.12, 2.2, 0x3d6b4a, 0xc98d4e),
    ...umbrella(beside(0.1, 0.14), 0.12, 0.4, 0xe0a63f, 0x5a301d),
  ]
}

/**
 * For the luggage of guests: a hoop of brass over a deck on four wheels. It is
 * empty, as a bag on it would look like one to carry.
 */
export const luggageCart = (area: Area): BufferGeometry[] => {
  const { x, z } = middleOf(area)
  const [half, deep, deck, spring] = [0.32, 0.24, 0.2, 0.86]
  const bends = 10
  const hoop = (south: number) =>
    rod(
      [
        [x - half, deck, z + south] as const,
        ...Array.from({ length: bends + 1 }, (_, i) => {
          const turn = Math.PI * (1 - i / bends)
          return [
            x + half * Math.cos(turn),
            spring + half * Math.sin(turn),
            z + south,
          ] as const
        }),
        [x + half, deck, z + south] as const,
      ],
      ...([0.024, BRASS, 20] as const),
    )
  const corners = [-1, 1].flatMap((right) =>
    [-1, 1].map((down) => ({
      x: x + right * (half - 0.03),
      z: z + down * (deep - 0.05),
    })),
  )
  const plate = {
    ...{ x: x - half - 0.05, z: z - deep - 0.03 },
    ...{ width: 2 * half + 0.1, depth: 2 * deep + 0.06 },
  }
  const felt = {
    ...{ x: plate.x + 0.04, z: plate.z + 0.04 },
    ...{ width: plate.width - 0.08, depth: plate.depth - 0.08 },
  }
  return [
    ...[
      hoop(0),
      ball({ x, z }, spring + half + 0.045, 0.05, BRASS),
      block(plate, ...([deck - 0.04, 0.05, BRASS, 0.02] as const)),
    ].map(polished),
    cover(
      block(felt, ...([deck, 0.025, 0x8c3442, 0.012] as const)),
      ...(["plain", 0] as const),
    ),
    ...corners.map((spot) =>
      cover(
        // Turned as if it stood, and then laid on its side to roll
        spindle(
          { x: 0, z: 0 },
          [
            [0, -0.03],
            [0.07, -0.03],
            [0.08, -0.015],
            [0.08, 0.015],
            [0.07, 0.03],
            [0, 0.03],
          ],
          0x2a1d1b,
          16,
        )
          .rotateX(Math.PI / 2)
          .translate(spot.x, 0.08, spot.z),
        ...(["plain", 0.4] as const),
      ),
    ),
  ]
}
