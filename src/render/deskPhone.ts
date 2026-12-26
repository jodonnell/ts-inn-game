import type { BufferGeometry } from "three"
import { isOnPhone } from "@/src/sim/phone"
import { middleOf, roomAt } from "@/src/sim/world"
import type { Crowd } from "./crowd"
import type { Frame } from "./frame"
import { TOPS } from "./furniture"
import {
  block,
  BRASS,
  glazed,
  join,
  polished,
  rod,
  spindle,
  type Corner,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"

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
const CRADLE = 0.195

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
const shakenAt = (seconds: number) => {
  const now = seconds % RING.every
  const isRinging = RING.bursts.some(([from, to]) => now >= from && now < to)
  if (!isRinging) return { turn: 0, up: 0 }
  const swing = Math.sin(2 * Math.PI * SHAKE.perSecond * now)
  const hop = Math.abs(Math.cos(2 * Math.PI * SHAKE.perSecond * now))
  return { turn: SHAKE.turn * swing, up: SHAKE.up * hop }
}

/** The phone at the front desk, and its handset, if the inn has one. */
export const createPhoneView = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
  handsetOf: Crowd["handsetOf"],
) => {
  if (!world.phone) return undefined
  const middle = middleOf(world.phone)
  if (map !== roomAt(world, middle)) return undefined
  const own = materialOf(map)
  const at = toSpace(middle, TOPS.desk, config)
  const body = meshOf(deskPhone(), "desk phone", own)
  const held = meshOf(handset(), "handset", own)
  body.position.copy(at)
  roomOf(map).group.add(body, held)
  return ({ current, alpha }: Frame, isCalm: boolean) => {
    const { rings } = current.phone
    const steps = rings ? current.step + alpha - rings.since : 0
    const isShaking = rings !== undefined && !isCalm
    const { turn, up } = isShaking
      ? shakenAt(steps / config.stepsPerSecond)
      : { turn: 0, up: 0 }
    body.rotation.y = TURN + turn
    const player = current.players.find(isOnPhone)
    // The night porter: see porter.ts.
    const guest = current.guests.find(({ onCall }) => onCall)
    const user = player ?? guest
    const kind = player ? "player" : "guest"
    const taken = user && handsetOf({ kind, id: user.id })
    if (taken) {
      // Upright, with its ends to their head
      held.rotation.set(0, taken.heading, Math.PI / 2, "YXZ")
      held.position.copy(taken.at)
      return
    }
    held.rotation.set(0, TURN + turn, 0)
    held.position.set(at.x, at.y + CRADLE + up, at.z)
  }
}
