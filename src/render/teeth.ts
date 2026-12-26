import { Vector3, type BufferGeometry } from "three"
import { roomAt } from "@/src/sim/world"
import type { Crowd } from "./crowd"
import { secondsOf, type Frame } from "./frame"
import { block, cover, join } from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * The wind-up teeth that make the noises of a séance: see src/sim/teeth.ts. They chatter
 * and hop on their floorboard, and in the hand of whoever has them.
 */

const GUMS = 0xd9566a
const WHITE = 0xfffaf0
const FEET = 0xe8a92c

/** How wide they are, and how deep, in tiles. */
const WIDE = 0.34
const DEEP = 0.24
const TEETH = 5

/** A row of teeth in its gums, which are over them or under them, from its foot at 0. */
const jawShape = (isUpper: boolean): BufferGeometry => {
  const wide = WIDE / TEETH
  const row = Array.from({ length: TEETH }, (_, i) =>
    cover(
      block(
        {
          ...{ x: -WIDE / 2 + i * wide + 0.004, z: DEEP / 2 - 0.05 },
          ...{ width: wide - 0.008, depth: 0.06 },
        },
        ...([isUpper ? 0 : 0.05, 0.06, WHITE, 0.012] as const),
      ),
      ...(["plain", 0.7] as const),
    ),
  )
  const gums = cover(
    block(
      { x: -WIDE / 2 - 0.01, z: -DEEP / 2, width: WIDE + 0.02, depth: DEEP },
      ...([isUpper ? 0.05 : 0, 0.06, GUMS, 0.03] as const),
    ),
    ...(["plain", 0.6] as const),
  )
  const feet = isUpper
    ? []
    : [-0.09, 0.09].map((x) =>
        cover(
          block(
            { x: x - 0.045, z: -0.04, width: 0.09, depth: 0.2 },
            ...([-0.04, 0.045, FEET, 0.02] as const),
          ),
          ...(["plain", 0.4] as const),
        ),
      )
  return join([gums, ...row, ...feet])
}

/** How far the lower row is over the floor, and the upper over that when they are shut. */
const FOOT = 0.04
const SHUT = 0.1
/** How far they open, how often in a second, and how high they hop. */
const OPENS = 0.09
const TIMES = 5
const HOPS = 0.03
/** Where they are from the hand that has them. */
const FROM_HAND = new Vector3(0, 0.02, 0)

export const createTeethView = (stage: Stage, keyOf: Crowd["keyOf"]) => {
  const { config, inn, material, meshOf, materialOf } = stage
  const upper = meshOf(jawShape(true), "upper teeth")
  const lower = meshOf(jawShape(false), "lower teeth")
  inn.add(upper, lower)

  return (
    frame: Frame,
    /** The rooms in view, and the one the player is in. */
    maps: readonly string[],
    own: string,
    isCalm: boolean,
  ) => {
    const { seance } = frame.current
    const { at, by } = seance?.teeth ?? {}
    const hand = by === undefined ? null : keyOf({ kind: "player", id: by })
    const room = at && by === undefined ? roomAt(stage.world, at) : null
    const isSeen = hand !== null || (room !== null && maps.includes(room))
    const seconds = secondsOf(frame, config)
    const turn = isCalm ? 0.5 : seconds * TIMES
    const open = Math.abs(Math.sin(Math.PI * turn))
    for (const mesh of [upper, lower]) {
      mesh.visible = isSeen
      if (!isSeen || !at) continue
      if (hand) mesh.position.copy(hand).add(FROM_HAND)
      else mesh.position.copy(toSpace(at, FOOT + HOPS * (1 - open), config))
      mesh.material = room === null ? material : materialOf(room)
      mesh.castShadow = room === own
    }
    upper.position.y += SHUT - 0.05 + OPENS * open
  }
}
