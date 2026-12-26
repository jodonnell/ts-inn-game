import type { BufferGeometry } from "three"
import type { FoundId } from "@/src/sim/raid/kit"
import {
  block,
  BRASS,
  IRON,
  join,
  mixed,
  polished,
  post,
  spindle,
  varnished,
} from "../shapes"

/*
 * What is found out there to fight with, as it is held: it points to the south, and the hand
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

const STRINGS = 9
const mop = () =>
  join([
    varnished(
      block(
        { x: -0.022, z: -0.42, width: 0.044, depth: 1.5 },
        ...([0, 0.044, 0xc58d4e, 0.012] as const),
      ),
    ),
    block(
      { x: -0.13, z: 1.02, width: 0.26, depth: 0.09 },
      ...([-0.02, 0.09, 0x3f7fa8, 0.03] as const),
    ),
    ...Array.from({ length: STRINGS }, (_, i) =>
      block(
        {
          x: -0.17 + (i / STRINGS) * 0.34,
          z: 1.08 + (i % 2) * 0.02,
          ...{ width: 0.05, depth: 0.27 - Math.abs(i - 4) * 0.018 },
        },
        ...([-0.05 + (i % 3) * 0.02, 0.07] as const),
        ...([mixed(0xf2ead6, 0xc9bda0, (i % 3) / 2), 0.02] as const),
      ),
    ),
  ])

/** The bell of the front desk, which somebody took along when they didn't check out. */
export const deskBell = () => {
  const at = { x: 0, z: 0 }
  return join([
    varnished(
      spindle(
        at,
        [
          [0.24, 0],
          [0.25, 0.05],
          [0.2, 0.08],
          [0, 0.08],
        ],
        ...([0x4a2418, 26] as const),
      ),
    ),
    polished(
      spindle(
        at,
        [
          [0.205, 0.1],
          [0.2, 0.15],
          [0.165, 0.23],
          [0.1, 0.285],
          [0, 0.3],
        ],
        ...([BRASS, 26] as const),
      ),
    ),
    polished(post(at, 0.03, 0.03, 0.29, 0.07, BRASS)),
  ])
}

/** A tin box with a red cross on its lid. */
export const bandageBox = () =>
  join([
    block(
      { x: -0.17, z: -0.12, width: 0.34, depth: 0.24 },
      ...([0, 0.17, 0xf4efe4, 0.03] as const),
    ),
    block(
      { x: -0.09, z: -0.025, width: 0.18, depth: 0.05 },
      ...([0.165, 0.012, 0xd13a30, 0] as const),
    ),
    block(
      { x: -0.025, z: -0.09, width: 0.05, depth: 0.18 },
      ...([0.166, 0.012, 0xd13a30, 0] as const),
    ),
  ])

/** A box of rounds, with some of them on top. */
export const roundsBox = (color: number, round: number) =>
  join([
    block(
      { x: -0.16, z: -0.11, width: 0.32, depth: 0.22 },
      ...([0, 0.14, color, 0.015] as const),
    ),
    ...[-0.09, 0, 0.09].map((x) =>
      polished(post({ x, z: 0 }, 0.03, 0.03, 0.13, 0.1, round)),
    ),
  ])

const SHAPES: Readonly<Record<FoundId, () => BufferGeometry>> = {
  ...{ shotgun, nailer, mop },
}
export const armShape = (kind: FoundId) => SHAPES[kind]()
