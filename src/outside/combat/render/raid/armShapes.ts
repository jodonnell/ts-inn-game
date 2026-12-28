import type { BufferGeometry } from "three"
import type { Held } from "@/src/outside/combat/sim/raid/kit"
import {
  block,
  BRASS,
  IRON,
  join,
  post,
  polished,
  varnished,
} from "@/src/shared/render/shapes"

/*
 * What there is to fight with, as it is held: it points to the south, and the hand
 * is where all of them begin. One unit is a tile.
 */

const STEEL = 0x8f98a8

const pistol = () => [
  polished(
    block(
      { x: -0.035, z: -0.03, width: 0.07, depth: 0.36 },
      0,
      0.085,
      0x8f98a8,
      0.012,
    ),
  ),
  block(
    { x: -0.03, z: -0.05, width: 0.06, depth: 0.1 },
    -0.13,
    0.15,
    0x5d3a24,
    0.015,
  ),
  polished(post({ x: 0, z: 0.3 }, 0.012, 0.012, 0.08, 0.03, BRASS)),
  block(
    { x: -0.008, z: 0.05, width: 0.016, depth: 0.07 },
    -0.05,
    0.05,
    IRON,
    0,
  ),
]

const shotgun = () => [
  // Two barrels, side by side
  ...[-0.038, 0.038].map((x) =>
    polished(
      block(
        { x: x - 0.032, z: 0.02, width: 0.064, depth: 0.66 },
        ...([0.02, 0.07, STEEL, 0.02] as const),
      ),
    ),
  ),
  varnished(
    block(
      { x: -0.055, z: 0.16, width: 0.11, depth: 0.24 },
      ...([-0.05, 0.075, 0x7a4526, 0.02] as const),
    ),
  ),
  varnished(
    block(
      { x: -0.045, z: -0.34, width: 0.09, depth: 0.36 },
      ...([-0.09, 0.13, 0x8a5230, 0.025] as const),
    ),
  ),
  polished(
    block(
      { x: -0.06, z: -0.02, width: 0.12, depth: 0.1 },
      ...([-0.03, 0.13, BRASS, 0.015] as const),
    ),
  ),
]

const YELLOW = 0xe8b021
const nailer = () => [
  block(
    { x: -0.06, z: -0.07, width: 0.12, depth: 0.32 },
    ...([0, 0.14, YELLOW, 0.03] as const),
  ),
  block(
    { x: -0.045, z: -0.05, width: 0.09, depth: 0.11 },
    ...([-0.16, 0.17, 0x2c2c31, 0.02] as const),
  ),
  // The nails hang down in front.
  block(
    { x: -0.03, z: 0.13, width: 0.06, depth: 0.09 },
    ...([-0.2, 0.22, IRON, 0.01] as const),
  ),
  polished(
    block(
      { x: -0.025, z: 0.24, width: 0.05, depth: 0.1 },
      ...([0.03, 0.06, STEEL, 0.01] as const),
    ),
  ),
]

const knife = () => [
  varnished(
    block(
      { x: -0.03, z: -0.13, width: 0.06, depth: 0.19 },
      ...([-0.035, 0.075, 0x7a4526, 0.02] as const),
    ),
  ),
  polished(
    block(
      { x: -0.04, z: 0.05, width: 0.08, depth: 0.045 },
      ...([-0.045, 0.095, BRASS, 0.012] as const),
    ),
  ),
  // The blade gets narrower twice, towards its point.
  ...(
    [
      [0.09, 0.2, 0.082],
      [0.27, 0.1, 0.06],
      [0.35, 0.07, 0.034],
    ] as const
  ).map(([z, depth, high]) =>
    polished(
      block(
        { x: -0.014, z, width: 0.028, depth },
        ...([-0.035, high, STEEL, 0.01] as const),
      ),
    ),
  ),
]

const RED = 0xc2412d
const DARK = 0x2c2c31

/** A part of a weapon that is as wide to its left as to its right. */
const part = (
  { z, depth, wide }: Readonly<{ z: number; depth: number; wide: number }>,
  bottom: number,
  height: number,
  color: number,
) =>
  block(
    { x: -wide / 2, z, width: wide, depth },
    ...([bottom, height, color, 0.012] as const),
  )

/** What each step adds to each, larger than it would be, as it is seen from far above. */
const ADDS: Readonly<
  Record<Held, readonly (() => readonly BufferGeometry[])[]>
> = {
  pistol: [
    // A longer magazine
    () => [
      polished(
        part({ z: -0.045, depth: 0.09, wide: 0.07 }, -0.23, 0.11, BRASS),
      ),
    ],
    // A lever on top
    () => [part({ z: 0.02, depth: 0.12, wide: 0.085 }, 0.05, 0.06, RED)],
    // A silencer
    () => [
      part({ z: 0.31, depth: 0.26, wide: 0.1 }, -0.005, 0.1, DARK),
      polished(
        part({ z: 0.35, depth: 0.035, wide: 0.112 }, -0.011, 0.112, BRASS),
      ),
    ],
  ],
  shotgun: [
    // Shells along its side
    () =>
      [-0.24, -0.17, -0.1, -0.03].map((z) =>
        block(
          { x: 0.045, z, width: 0.06, depth: 0.045 },
          ...([-0.03, 0.12, RED, 0.012] as const),
        ),
      ),
    // A lever below
    () => [
      polished(part({ z: -0.06, depth: 0.2, wide: 0.05 }, -0.14, 0.05, BRASS)),
    ],
    // A wide mouth
    () => [
      polished(part({ z: 0.6, depth: 0.06, wide: 0.17 }, 0, 0.11, BRASS)),
      polished(part({ z: 0.65, depth: 0.1, wide: 0.22 }, -0.015, 0.14, BRASS)),
    ],
  ],
  nailer: [
    // A longer row of nails
    () => [part({ z: 0.1, depth: 0.15, wide: 0.075 }, -0.3, 0.3, STEEL)],
    // A bottle of air
    () => [part({ z: -0.24, depth: 0.18, wide: 0.13 }, 0, 0.13, RED)],
    // A long tip of brass
    () => [
      polished(part({ z: 0.24, depth: 0.06, wide: 0.12 }, 0, 0.12, BRASS)),
      polished(part({ z: 0.3, depth: 0.2, wide: 0.07 }, 0.025, 0.07, BRASS)),
    ],
  ],
  knife: [
    // Its grip is wound with red.
    () =>
      [-0.11, -0.05, 0.01].map((z) =>
        part({ z, depth: 0.03, wide: 0.075 }, -0.045, 0.095, RED),
      ),
  ],
}

const PLAIN = { pistol, shotgun, nailer, knife } satisfies Readonly<
  Record<Held, () => BufferGeometry[]>
>

/** A weapon as it is after so many steps, with what each of them has added. */
export const armShape = (kind: Held, steps = 0): BufferGeometry =>
  join([
    ...PLAIN[kind](),
    ...ADDS[kind].slice(0, steps).flatMap((each) => each()),
  ])
