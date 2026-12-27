import type { BufferGeometry } from "three"
import type { Held } from "@/src/outside/combat/sim/raid/kit"
import {
  block,
  BRASS,
  cutout,
  IRON,
  join,
  polished,
  varnished,
} from "@/src/shared/render/shapes"

/*
 * What there is to fight with besides the pistol, as it is held: it points to the south, and the hand
 * is where all three begin. One unit is a tile.
 */

const STEEL = 0x8f98a8

const shotgun = () =>
  join([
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
  ])

const YELLOW = 0xe8b021
const nailer = () =>
  join([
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
  ])

/** How it bends to the left of its handle, and back towards who holds it, down to a point. */
const BLADE = [
  ...([
    [-0.02, 0.76],
    [0.2, 0.75],
    [0.38, 0.69],
    [0.52, 0.58],
  ] as const),
  [0.62, 0.42],
  ...([
    [0.48, 0.52],
    [0.34, 0.59],
    [0.18, 0.63],
    [-0.02, 0.63],
  ] as const),
] as const

/** A long handle that goes on behind the hand, and the blade across its end, to the left. */
const scythe = () =>
  join([
    varnished(
      block(
        { x: -0.028, z: -0.42, width: 0.056, depth: 1.14 },
        ...([-0.028, 0.056, 0x8a5a32, 0.02] as const),
      ),
    ),
    // What the other hand is on
    varnished(
      block(
        { x: -0.02, z: -0.3, width: 0.04, depth: 0.045 },
        ...([0.02, 0.12, 0x6b4224, 0.015] as const),
      ),
    ),
    polished(
      block(
        { x: -0.045, z: 0.64, width: 0.09, depth: 0.1 },
        ...([-0.045, 0.09, IRON, 0.012] as const),
      ),
    ),
    polished(
      cutout(BLADE, 0.03, 0.05, STEEL)
        .rotateX(Math.PI / 2)
        .translate(0, 0.065, 0),
    ),
  ])

const SHAPES = { shotgun, nailer, scythe } satisfies Readonly<
  Record<Exclude<Held, "pistol">, () => BufferGeometry>
>
export const armShape = (kind: keyof typeof SHAPES) => SHAPES[kind]()
