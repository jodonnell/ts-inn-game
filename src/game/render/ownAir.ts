import { Group } from "three"
import type { WholeState } from "@/src/game/sim/state"
import type { Stage } from "@/src/render/stage"
import {
  block,
  bothSides,
  join,
  polished,
  post,
  rod,
  surface,
  turnedSouth,
  type Corner3,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import { findRoom } from "@/src/sim/world"

/*
 * What a guest has built to make air of their own: a fan in a colander, on a crate, with a jar of
 * something green that it blows through. See events/ownAir.ts in src/game/sim.
 */

const [CRATE, TAPE, TIN, GREEN, CORD, BLADE] = [
  0x7d5c3b, 0xb9b4a6, 0xa9b0b2, 0x5f8a4c, 0x23262b, 0xc8703c,
]
/** The middle of its fan above the floor, and how wide its colander is. */
const [MIDDLE, WIDE] = [0.56, 0.2]
/** How far the fan turns in a step. */
const TURNS = 0.55

const stand = () => {
  const colander = surface(
    ...([24, 7] as const),
    (u, v) => {
      const turn = 2 * Math.PI * u
      const out = WIDE * Math.sin((v * Math.PI) / 2)
      return [
        out * Math.cos(turn),
        MIDDLE + out * Math.sin(turn),
        -0.16 * Math.cos((v * Math.PI) / 2),
      ]
    },
    // Its holes, in rings
    (u, v) =>
      v > 0.3 && v < 0.9 && Math.floor(u * 24) % 2 === Math.floor(v * 7) % 2
        ? CORD
        : TIN,
  )
  const cord: readonly Corner3[] = [
    [-0.16, 0.2, -0.14],
    [-0.3, 0.03, -0.1],
    [-0.42, 0.02, 0.08],
    [-0.34, 0.02, 0.22],
  ]
  return join([
    block({ x: -0.22, z: -0.17, width: 0.44, depth: 0.34 }, 0, 0.3, CRATE),
    block({ x: -0.225, z: -0.05, width: 0.45, depth: 0.07 }, 0.02, 0.285, TAPE),
    polished(bothSides(colander)),
    post({ x: 0, z: -0.12 }, 0.03, 0.03, 0.3, 0.2, TAPE),
    // The jar, and what it is stopped with
    post({ x: 0.15, z: 0.08 }, 0.055, 0.055, 0.3, 0.15, GREEN),
    post({ x: 0.15, z: 0.08 }, 0.035, 0.03, 0.45, 0.04, TAPE),
    rod(
      [
        [0.15, 0.47, 0.08],
        [0.24, 0.6, 0.02],
        [0.17, 0.62, -0.05],
      ],
      0.014,
      CORD,
    ),
    rod(cord, 0.012, CORD),
  ])
}

/** Three blades round its own middle */
const fan = () =>
  join([
    ...[0, 1, 2].map((i) =>
      block(
        { x: -0.035, z: -0.006, width: 0.07, depth: 0.012 },
        0.02,
        0.14,
        BLADE,
      )
        .rotateY(0.5)
        .rotateZ((i * 2 * Math.PI) / 3),
    ),
    turnedSouth(
      [0, 0, -0.02],
      [
        [0.03, 0],
        [0.025, 0.05],
        [0, 0.055],
      ],
      TAPE,
    ),
  ])

export const createOwnAirView = ({ world, config, meshOf }: Stage) => {
  const group = new Group()
  const machine = meshOf(stand(), "air of their own")
  const blades = meshOf(fan(), "fan of their own")
  group.add(machine, blades)
  return {
    group,
    show({ town, step }: WholeState, shown: readonly string[]) {
      const at = town?.events?.ownAir?.at
      const room = at && findRoom(world, at)
      const isSeen = room !== undefined && shown.includes(room)
      machine.visible = blades.visible = isSeen
      if (!at || !isSeen) return
      const { x, z } = toSpace(at, 0, config)
      machine.position.set(x, 0, z)
      blades.position.set(x, MIDDLE, z)
      blades.rotation.z = (step * TURNS) % (2 * Math.PI)
    },
  }
}
