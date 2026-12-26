import type { BufferGeometry } from "three"
import type { GameState } from "@/src/sim/state"
import { secondsOf, type Frame } from "./frame"
import { spotsOnTop } from "./ornaments"
import { cover, join, polished, spindle } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"

/*
 * The brass bell of the front desk, and how it shakes as somebody rings it.
 */

/** Whether the bell has rung from one state to a later one. */
export type IsRung = (last: GameState, state: GameState) => boolean

const ORIGIN = { x: 0, z: 0 }

/** To ring for the manager with, and what guests should see first. */
const deskBell = (): BufferGeometry =>
  join([
    cover(
      spindle(
        ORIGIN,
        [
          [0, 0],
          [0.1, 0],
          [0.1, 0.018],
          [0.085, 0.026],
        ],
        0x3a2018,
        18,
      ),
      "plain",
      0.6,
    ),
    polished(
      spindle(
        ORIGIN,
        [
          [0.092, 0.03],
          [0.088, 0.055],
          [0.066, 0.088],
          [0.03, 0.104],
          [0.014, 0.106],
          [0.014, 0.125],
          [0.026, 0.13],
          [0.022, 0.145],
          [0, 0.15],
        ],
        0xf6c95a,
        18,
      ),
    ),
  ]).scale(1.45, 1.45, 1.45)

/** For how many seconds it shakes, how far it tips over at first, and how fast. */
const SHAKE = { lasts: 0.9, tips: 0.26, hops: 0.035, perSecond: 7 }

/** How it is so many seconds after it was rung. */
const shakenAt = (seconds: number) => {
  if (seconds < 0 || seconds >= SHAKE.lasts) return { tip: 0, up: 0 }
  const left = (1 - seconds / SHAKE.lasts) ** 2
  const swing = Math.sin(2 * Math.PI * SHAKE.perSecond * seconds)
  return {
    tip: SHAKE.tips * left * swing,
    up: SHAKE.hops * left * Math.abs(swing),
  }
}

/** Every bell that stands somewhere: they shake together. */
export const createBellView = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
  isRung: IsRung,
) => {
  const bells = spotsOnTop(world.rooms[map], "bell").map((spot) => {
    const mesh = meshOf(deskBell(), "desk bell", materialOf(map))
    mesh.position.copy(spot)
    roomOf(map).group.add(mesh)
    return { mesh, bottom: spot.y }
  })
  if (bells.length === 0) return undefined
  let last: GameState | undefined
  /** The picture's time when it was last rung. */
  let rungAt = -Infinity
  return (frame: Frame, isCalm: boolean) => {
    const { current } = frame
    if (last && current !== last && isRung(last, current))
      rungAt = current.step / config.stepsPerSecond
    last = current
    const { tip, up } = isCalm
      ? { tip: 0, up: 0 }
      : shakenAt(secondsOf(frame, config) - rungAt)
    for (const { mesh, bottom } of bells) {
      mesh.rotation.set(0.4 * tip, 0, tip)
      mesh.position.y = bottom + up
    }
  }
}
