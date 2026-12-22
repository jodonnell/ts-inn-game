import type { BufferGeometry } from "three"
import {
  BRASS,
  block,
  glazed,
  join,
  polished,
  rod,
  spindle,
  type Corner,
} from "./shapes"

/*
 * The old telephone at the front desk, from the middle of its underside, and how
 * it shakes as it rings.
 */

/**
 * When it rings, in seconds: twice, and then a pause, over and over. The sound of
 * scripts/make-ring.mjs is as long, and rings at the same times.
 */
export const RING = {
  every: 2,
  bursts: [
    [0, 0.4],
    [0.6, 1],
  ],
} as const

const ENAMEL = 0x24211f
const IVORY = 0xf3e6c8

/** How far it is turned from the south to the east, for its dial to be seen. */
export const TURN = 0.55

/** Where its handset lies: the middle of that is so high over the desk. */
export const CRADLE = 0.195

const DIAL: readonly Corner[] = [
  [0.078, 0],
  [0.074, 0.008],
  [0.03, 0.01],
]
const HUB: readonly Corner[] = [
  [0.032, 0.008],
  [0.03, 0.016],
  [0, 0.018],
]

/** The dial leans back on the front of the body. */
const onFront = (shape: BufferGeometry) =>
  shape.rotateX(0.72).translate(0, 0.092, 0.075)

export const deskPhone = (): BufferGeometry =>
  join([
    glazed(
      block({ x: -0.13, z: -0.12, width: 0.26, depth: 0.25 }, 0, 0.03, ENAMEL),
    ),
    // The body, narrower towards the top
    glazed(
      spindle(
        { x: 0, z: 0 },
        [
          [0.13, 0.025],
          [0.11, 0.05],
          [0.068, 0.1],
          [0.054, 0.145],
          [0.05, 0.16],
          [0, 0.162],
        ],
        ENAMEL,
        20,
      ),
    ),
    glazed(onFront(spindle({ x: 0, z: 0 }, DIAL, IVORY, 20))),
    polished(onFront(spindle({ x: 0, z: 0 }, HUB, BRASS, 14))),
    ...Array.from({ length: 10 }, (_, i) => {
      const turn = 0.5 + (i * 2 * Math.PI) / 12
      const at = { x: 0.054 * Math.sin(turn), z: 0.054 * Math.cos(turn) }
      const hole: readonly Corner[] = [
        [0.01, 0.008],
        [0.01, 0.011],
        [0, 0.0112],
      ]
      return onFront(spindle(at, hole, ENAMEL, 8))
    }),
    // Two forks, for the handset to lie in
    ...[-0.065, 0.065].flatMap((x) =>
      [-0.03, 0.03].map((z) =>
        polished(
          rod(
            [
              [x * 0.6, 0.15, 0],
              [x, 0.165, z * 0.7],
              [x, 0.2, z],
            ],
            0.009,
            BRASS,
          ),
        ),
      ),
    ),
  ])

/** To speak into and to hear with, from its middle, with both ends down. */
export const handset = (): BufferGeometry =>
  join([
    glazed(
      rod(
        [
          [-0.135, 0, 0],
          [-0.07, 0.022, 0],
          [0.07, 0.022, 0],
          [0.135, 0, 0],
        ],
        0.022,
        ENAMEL,
      ),
    ),
    ...[-0.135, 0.135].flatMap((x) => [
      glazed(
        spindle(
          { x, z: 0 },
          [
            [0.05, -0.034],
            [0.044, -0.01],
            [0.028, 0.014],
            [0, 0.022],
          ],
          ENAMEL,
          14,
        ),
      ),
      // A brass ring round each end
      polished(
        spindle(
          { x, z: 0 },
          [
            [0, -0.047],
            [0.052, -0.047],
            [0.054, -0.034],
            [0.05, -0.032],
          ],
          BRASS,
          14,
        ),
      ),
    ]),
  ])

/** How far it shakes: turned, in radians, and its handset up, in tiles. */
const SHAKE = { turn: 0.035, up: 0.012, perSecond: 11 }

/** How it is so many seconds after it began to ring, at rest between the rings. */
export const shakenAt = (seconds: number) => {
  const now = seconds % RING.every
  const isRinging = RING.bursts.some(([from, to]) => now >= from && now < to)
  if (!isRinging) return { turn: 0, up: 0 }
  const swing = Math.sin(2 * Math.PI * SHAKE.perSecond * now)
  const hop = Math.abs(Math.cos(2 * Math.PI * SHAKE.perSecond * now))
  return { turn: SHAKE.turn * swing, up: SHAKE.up * hop }
}
