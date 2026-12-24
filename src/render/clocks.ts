import type { BufferGeometry } from "three"
import { minuteOfDayAt, playStepAt } from "@/src/sim/clock"
import type { RoomMap } from "@/src/sim/world"
import type { Frame } from "./frame"
import { block, BRASS, join, polished, spindle, varnished } from "./shapes"
import { toSpace, type SpacePoint } from "./space"
import type { Stage } from "./stage"

/*
 * Clocks on walls that face south. They show the game's time: only their hands
 * turn.
 */

/** How high the middle is, and how far out from the wall the hands go round. */
const MIDDLE = 1.36
const OUT = { face: 0.045, hour: 0.05, minute: 0.056 }
const INK = 0x2b2320

/** Its case, its dial and a mark for every hour, around its foot on the wall. */
export const clockFace = (width: number): BufferGeometry[] => {
  const half = width / 2
  const upright = (shape: BufferGeometry) =>
    shape.rotateX(Math.PI / 2).translate(0, MIDDLE, 0)
  const marks = Array.from({ length: 12 }, (_, i) => {
    const isQuarter = i % 3 === 0
    const [long, wide] = isQuarter ? [0.06, 0.034] : [0.04, 0.02]
    return block(
      { x: -wide / 2, z: OUT.face - 0.004, width: wide, depth: 0.006 },
      ...([half - 0.065 - long, long, INK, 0] as const),
    )
      .rotateZ((-i / 12) * 2 * Math.PI)
      .translate(0, MIDDLE, 0)
  })
  return [
    varnished(
      upright(
        spindle(
          { x: 0, z: 0 },
          [
            [half, 0],
            [half, 0.04],
            [half - 0.015, 0.065],
            [half - 0.035, 0.065],
            [half - 0.04, OUT.face],
          ],
          ...([0x6b3524, 36] as const),
        ),
      ),
    ),
    polished(
      upright(
        spindle(
          { x: 0, z: 0 },
          [
            [half - 0.035, 0.05],
            [half - 0.045, 0.054],
            [half - 0.055, OUT.face],
          ],
          ...([BRASS, 36] as const),
        ),
      ),
    ),
    upright(
      spindle(
        { x: 0, z: 0 },
        [
          [half - 0.036, OUT.face - 0.002],
          [0, OUT.face - 0.002],
        ],
        ...([0xfdf6e3, 36] as const),
      ),
    ),
    ...marks,
  ]
}

/** Both point up from the middle of their clock. */
export const clockHands = (width: number) => {
  const hand = (long: number, wide: number) =>
    join([
      block(
        { x: -wide / 2, z: 0, width: wide, depth: 0.005 },
        ...([-0.04, long + 0.04, INK, 0] as const),
      ),
    ])
  return { hour: hand(0.24 * width, 0.04), minute: hand(0.37 * width, 0.026) }
}

/** The clocks of a room, with where the hands of each go round. */
export const clocksIn = ({ scenery }: RoomMap) =>
  scenery.hanging
    .filter(({ kind }) => kind === "clock")
    .map((clock) => {
      const at = (out: number): SpacePoint => {
        const { x, z } = toSpace(clock)
        return { x, y: MIDDLE, z: z + out }
      }
      return { ...clock, hour: at(OUT.hour), minute: at(OUT.minute) }
    })

/** How far round the hands are so many minutes after midnight, as angles. */
export const handsAt = (minuteOfDay: number) => ({
  hour: ((minuteOfDay / 720) % 1) * -2 * Math.PI,
  minute: ((minuteOfDay / 60) % 1) * -2 * Math.PI,
})

/** The hands of every clock, which show the time. */
export const createClockViews = ({
  world,
  config,
  roomOf,
  materialOf,
  meshOf,
}: Stage) => {
  const clocks = Object.entries(world.rooms).flatMap(([map, room]) =>
    clocksIn(room).map((clock) => {
      const shapes = clockHands(clock.width / config.unitsPerTile)
      const add = (hand: "hour" | "minute") => {
        const mesh = meshOf(shapes[hand], `${hand} hand`, materialOf(map))
        // Right before the dial, it would hardly be seen.
        mesh.castShadow = false
        mesh.position.copy(clock[hand])
        roomOf(map).groupFor(clock).add(mesh)
        return mesh
      }
      return { hour: add("hour"), minute: add("minute") }
    }),
  )
  return ({ current, alpha }: Frame) => {
    const { hour, minute } = handsAt(
      minuteOfDayAt(playStepAt(current, alpha), config),
    )
    for (const clock of clocks) {
      clock.hour.rotation.z = hour
      clock.minute.rotation.z = minute
    }
  }
}
