import { Color, type BufferGeometry } from "three"
import type { Foe } from "@/src/outside/combat/sim/yard/state"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import {
  ARM,
  bodice,
  HAND,
  LEG,
  limbs,
  lump,
  piece,
  shoes,
  SUIT,
  withBody,
  withHead,
} from "@/src/shared/render/bodies"
import {
  block,
  glazed,
  IRON,
  join,
  polished,
  post,
  rod,
  spindle,
  surface,
  type Corner3,
} from "@/src/shared/render/shapes"
import { BODY, HEAD, type Arm, type Stance } from "@/src/shared/render/stance"

/*
 * One of the Glazed: somebody who was baked in a kiln, white and shining, with their clothes
 * and their smile painted on. The top of their head is broken off, and one sees from above
 * that nothing is in it. They have the joints of a person.
 */

const CHINA = 0xf3f1ea
const INSIDE = 0x120e14
const CRACK = 0x4b4650
/** What each service was painted with */
const PAINTS = [0x2147a8, 0xa82440, 0x1f7552] as const

const within = (value: number) => Math.min(1, Math.max(0, value))

/** How high the edge of the hole in their head is, so far round. */
const rimAt = (round: number) =>
  0.62 + 0.12 * Math.sin(round * 3 + 1) + 0.07 * Math.sin(round * 7 + 2)

/** A line in the glaze, on the head or on the chest. */
const crack = (through: readonly Corner3[], wide = 0.007) =>
  rod(through, wide, CRACK, through.length * 2)

const head = (ink: number) => {
  const { radius, y } = HEAD
  const at = (round: number, up: number, out = 0): Corner3 => {
    const far = radius + out
    // A little narrower at the chin
    const wide = far * Math.cos(up) * (1.04 + 0.1 * Math.sin(up))
    return [
      Math.sin(round) * wide,
      y + Math.sin(up) * far,
      Math.cos(round) * wide * 0.98,
    ]
  }
  const shell = (out: number, isInner: boolean) =>
    surface(
      36,
      18,
      (u, v) => {
        const round = (isInner ? 1 - u : u) * 2 * Math.PI
        return at(round, -1.5 + (rimAt(round) + 1.5) * v, out)
      },
      isInner ? INSIDE : CHINA,
    )
  const edge = surface(
    36,
    1,
    (u, v) => {
      const round = u * 2 * Math.PI
      return at(round, rimAt(round), -0.032 * v)
    },
    0xcfc6b4,
  )
  const on = (turn: number, up: number, out = 0.004) => at(turn, up, out)
  const eye = (side: 1 | -1) => [
    // Round and wide open, and it looks at nobody
    lump(on(side * 0.36, 0.1, -0.008), [0.058, 0.07, 0.022], INSIDE, {
      ...{ turn: side * 0.36, sides: 12, rings: 8 },
    }),
    rod(
      [on(side * 0.2, 0.34), on(side * 0.36, 0.42), on(side * 0.54, 0.35)],
      ...([0.011, ink] as const),
    ),
    lump(on(side * 0.62, -0.24, -0.012), [0.062, 0.052, 0.02], 0xe88f8a, {
      ...{ turn: side * 0.62, sides: 12, rings: 6 },
    }),
  ]
  // From one ear nearly to the other, and shut
  const smile = rod(
    [-0.66, -0.42, -0.2, 0, 0.2, 0.42, 0.66].map((turn) =>
      on(turn, -0.5 + 0.58 * turn ** 2),
    ),
    ...([0.015, 0xb8202c] as const),
  )
  const ends = [1, -1].map((side) =>
    rod(
      [on(side * 0.6, -0.22), on(side * 0.7, -0.27), on(side * 0.72, -0.35)],
      ...([0.011, 0xb8202c] as const),
    ),
  )
  const cracks = [
    crack([on(0.5, 0.62), on(0.42, 0.4), on(0.62, 0.2), on(0.55, -0.05)]),
    crack([on(0.62, 0.2), on(0.8, 0.12), on(0.95, -0.12)]),
    crack([on(-1.1, 0.6), on(-0.95, 0.3), on(-1.15, 0), on(-1, -0.3)]),
    crack([on(2.4, 0.6), on(2.6, 0.2), on(2.3, -0.1)]),
  ]
  return withHead([
    glazed(shell(0, false)),
    shell(-0.032, true),
    edge,
    ...[...eye(1), ...eye(-1)],
    ...[smile, ...ends, ...cracks],
  ])
}

/** The gun points down as the arm hangs, and ahead once that is raised. */
const gun = (x: number) => [
  polished(
    block(
      { x: x - 0.034, z: -0.02, width: 0.068, depth: 0.09 },
      ...([HAND - 0.33, 0.34, IRON, 0.012] as const),
    ),
  ),
  block(
    { x: x - 0.028, z: -0.13, width: 0.056, depth: 0.13 },
    ...([HAND - 0.06, 0.075, 0x1c1c22, 0.012] as const),
  ),
  polished(post({ x, z: 0.025 }, 0.02, 0.02, HAND - 0.355, 0.03, 0xd8c27a)),
]

export const glazedShape = (which: number): BufferGeometry => {
  const ink = PAINTS[which % PAINTS.length]
  const pale = new Color(ink).lerp(new Color(CHINA), 0.55).getHex()
  const ring = (x: number, high: number, wide: number, color: number = ink) =>
    spindle(
      { x, z: 0 },
      [
        [wide * 0.8, high - 0.012],
        [wide, high - 0.008],
        [wide, high + 0.008],
        [wide * 0.8, high + 0.012],
      ],
      ...([color, 12] as const),
    )
  const sleeves = limbs(ARM, (x, sign) => [
    glazed(
      spindle(
        { x, z: 0 },
        [
          [0, HAND - 0.03],
          [0.036, HAND - 0.02],
          [0.034, HAND + 0.02],
          [0.026, HAND + 0.04],
          [0.031, ARM.bends - 0.02],
          [0.036, ARM.bends],
          [0.032, ARM.bends + 0.03],
          [0.044, BODY.shoulder.y - 0.03],
          [0.036, BODY.shoulder.y + 0.018],
          [0, BODY.shoulder.y + 0.03],
        ],
        ...([CHINA, 12] as const),
      ),
    ),
    ...[ring(x, HAND + 0.055, 0.034), ring(x, HAND + 0.09, 0.033, pale)],
    ...(sign < 0 ? gun(x) : []),
  ])
  const legs = limbs(LEG, (x) => [
    glazed(
      spindle(
        { x, z: 0 },
        [
          [0.028, 0.05],
          [0.031, 0.13],
          [0.036, LEG.bends],
          [0.033, 0.25],
          [0.044, 0.34],
          [0, 0.385],
        ],
        ...([CHINA, 12] as const),
      ),
    ),
    ring(x, 0.1, 0.034),
  ])
  const front = [0.42, 0.5, 0.58].map((high) =>
    lump([0, high, 0.088], [0.013, 0.013, 0.008], ink),
  )
  const coat = [
    glazed(bodice(SUIT, CHINA)),
    // Lapels, and a border of the service round the hem
    ...[1, -1].map((side) =>
      piece(
        SUIT,
        [3, 6],
        (u, v) => [side * (0.06 + 0.5 * v * (0.35 + u * 0.65)), 0.5 + 0.22 * v],
        ...([0.006, side > 0 ? ink : pale] as const),
      ),
    ),
    ...[0.345, 0.375].map((high, i) =>
      piece(
        SUIT,
        [28, 1],
        (u, v) => [(u - 0.5) * 2 * Math.PI, high + 0.016 * v],
        ...([0.006, i ? pale : ink] as const),
      ),
    ),
    ...front,
    // A bow tie, as they are dressed for something
    ...[1, -1].map((side) =>
      lump([side * 0.034, 0.73, 0.062], [0.032, 0.022, 0.014], ink, {
        tilt: side * 0.2,
      }),
    ),
    crack([
      [0.05, 0.68, 0.075],
      [0.03, 0.6, 0.09],
      [0.07, 0.54, 0.083],
      [0.05, 0.46, 0.095],
    ]),
  ]
  return join([
    ...withBody(coat),
    ...head(ink),
    ...sleeves,
    ...legs,
    ...shoes(ink, 1),
  ])
}

const HANGS: Arm = { forward: 0.05, out: 0.12, reach: 0.985, elbow: 0.2 }
/** Straight ahead from the shoulder, with nothing bent */
const AIMS: Arm = { forward: Math.PI / 2, out: -0.06, reach: 0.99, elbow: 0.1 }

const between = (from: Arm, to: Arm, share: number): Arm => ({
  forward: from.forward + (to.forward - from.forward) * share,
  out: from.out + (to.out - from.out) * share,
  reach: from.reach + (to.reach - from.reach) * share,
  elbow: from.elbow + (to.elbow - from.elbow) * share,
})

/** How one of them holds themselves: upright and stiff, as what is baked can't do otherwise. */
export const heldByGlazed = (
  { does, since, mind }: Pick<Foe, "does" | "since" | "mind">,
  stance: Stance,
  now: number,
  /** Any number of theirs, for no two to do the same at once */
  who: number,
): Stance => {
  const took = now - since
  const { warns, rests } = RAID.hunters.glazed
  // They tick, rather than move.
  const tick = Math.floor(now / 9 + who)
  const looks =
    mind?.mood === "looks" || mind?.mood === "listens"
      ? Math.sin(tick * 2.1) * 0.8
      : 0
  const upright: Stance = {
    ...stance,
    arms: { left: { ...HANGS, forward: 0.5, reach: 0.72 }, right: HANGS },
    body: {
      ...stance.body,
      lean: 0.02,
      twist: 0,
      roll: stance.body.roll * 0.4,
    },
    head: { turn: looks, nod: 0, tilt: Math.sin(tick * 1.3) * 0.16 },
  }
  if (does === "warns") {
    // Up it comes in one go, and then it is still.
    const up = within(took / (warns * 0.45)) ** 2
    return {
      ...upright,
      arms: { ...upright.arms, right: between(HANGS, AIMS, up) },
      body: { lean: -0.05 * up, twist: 0.22 * up, roll: 0, rise: 0 },
      head: { turn: -0.2 * up, nod: 0.02, tilt: 0.3 * up },
    }
  }
  if (does === "rests") {
    const kick = 1 - within(took / 4)
    const down = within((took - rests * 0.6) / (rests * 0.4))
    const arm = between(AIMS, HANGS, down)
    return {
      ...upright,
      arms: {
        ...upright.arms,
        right: { ...arm, forward: arm.forward + 0.55 * kick },
      },
      body: { lean: -0.16 * kick, twist: 0.22 * (1 - down), roll: 0, rise: 0 },
      head: { turn: 0, nod: -0.12 * kick, tilt: 0.3 * (1 - down) },
    }
  }
  return upright
}
