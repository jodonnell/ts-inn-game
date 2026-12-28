import { Group } from "three"
import { HALLOWAY } from "@/src/game/sim/events/numbers"
import type { WholeState } from "@/src/game/sim/state"
import type { Stage } from "@/src/render/stage"
import {
  bothSides,
  glazed,
  join,
  post,
  spindle,
  surface,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import { seatWith } from "@/src/sim/seats"
import { findRoom } from "@/src/sim/world"

/*
 * All that there is to be seen of Mr Halloway: his hat on the seat that he has, and the glass of
 * water that he was brought, which gets emptier. See events/halloway.ts in src/game/sim.
 */

const [FELT, BAND, GLASS, WATER] = [0xcbb58a, 0xa8483a, 0xe4eef0, 0x86bccb]
/** The top of a cushion in the lobby. */
const CUSHION = 0.4
/** People here have large heads. It is so many times as large as it is made. */
const HAT = 1.2
/** The glass stands on the floor, so far from the middle of the seat, on the side one gets up to. */
const DRINK = 0.72

/** With a brim that dips before and behind, and a dent along its crown */
const hat = () => {
  const brim = surface(
    ...([26, 4] as const),
    (u, v) => {
      const turn = -2 * Math.PI * u
      const out = 0.13 + 0.12 * v
      return [
        out * Math.cos(turn),
        0.02 + 0.045 * v * Math.cos(turn) ** 2,
        1.12 * out * Math.sin(turn),
      ]
    },
    () => FELT,
  )
  const crown = surface(
    ...([26, 8] as const),
    (u, v) => {
      const turn = -2 * Math.PI * u
      const out = 0.15 - 0.025 * v - 0.125 * Math.max(0, v - 0.75) * 4 * v
      const dent = 0.05 * Math.max(0, v - 0.7) * (1 / 0.3)
      return [
        out * Math.cos(turn),
        0.01 + 0.17 * Math.min(1, v / 0.75) - dent,
        1.15 * out * Math.sin(turn),
      ]
    },
    (_, v) => (v > 0.12 && v < 0.36 ? BAND : FELT),
  )
  return join([bothSides(brim), crown])
}

const HIGH = 0.22
const glass = () =>
  glazed(
    join([
      spindle(
        { x: 0, z: 0 },
        [
          [0.07, 0],
          [0.085, HIGH],
          [0.075, HIGH],
          [0.062, 0.012],
          [0, 0.012],
        ],
        ...([GLASS, 18] as const),
      ),
    ]),
  )

export const createHallowayView = (stage: Stage) => {
  const { world, config, meshOf } = stage
  const group = new Group()
  const his = meshOf(hat(), "hat of nobody")
  const drink = meshOf(glass(), "glass of nobody")
  const water = meshOf(
    glazed(post({ x: 0, z: 0 }, 0.068, 0.074, 0.012, 1, WATER)),
    "water in the glass of nobody",
  )
  group.add(his, drink, water)
  return {
    group,
    show(state: WholeState, shown: readonly string[]) {
      const him = state.town?.events?.halloway
      const seat = seatWith(world, him?.seat)
      const room = seat && findRoom(world, seat.beside)
      const isSeen = room !== undefined && shown.includes(room)
      his.visible = isSeen && (him?.does === "asks" || him?.does === "sits")
      drink.visible = water.visible = isSeen && him?.does === "sits"
      if (!seat || !his.visible) return
      const { x, z } = toSpace(seat.down, 0, config)
      his.position.set(x, CUSHION, z)
      his.rotation.y = 0.5
      his.scale.setScalar(HAT)
      for (const each of [drink, water])
        each.position.set(
          x + (seat.beside.x > seat.down.x ? DRINK : -DRINK),
          0,
          z,
        )
      // Nobody ever sees him drink.
      const left =
        (HALLOWAY.leaves - minutesIntoDay(timeOf(state, config), config)) /
        (HALLOWAY.leaves - HALLOWAY.comes.from)
      water.scale.y = HIGH * Math.min(0.8, Math.max(0.06, left))
    },
  }
}
