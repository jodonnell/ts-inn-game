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

const PLAIN = { pistol, shotgun, nailer, knife } satisfies Readonly<
  Record<Held, () => BufferGeometry[]>
>

/** A weapon as it is in somebody's hands. */
export const armShape = (kind: Held): BufferGeometry => join(PLAIN[kind]())
