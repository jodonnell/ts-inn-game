import { Group, SphereGeometry } from "three"
import type { WholeState } from "@/src/game/sim/state"
import { createTrack } from "@/src/render/animalTrack"
import { secondsOf, type Frame } from "@/src/render/frame"
import type { Stage } from "@/src/render/stage"
import {
  ball,
  glazed,
  join,
  mixed,
  paint,
  rod,
} from "@/src/shared/render/shapes"
import { findRoom } from "@/src/sim/world"

/*
 * What came home in a box of food: as large as a loaf, all plates like mother-of-pearl, on far too
 * many small feet. It looks where it goes, which is south.
 */

const [PEARL, ROSE] = [0xe4ddf0, 0xd9a9bd]
const [FEET, WHITE, BLACK] = [0xb98a9c, 0xfffaf0, 0x17120f]
const PLATES = 7
const SIDES = [-1, 1] as const

const eyes = (y: number, z: number, apart: number) =>
  SIDES.flatMap((side) => [
    ball({ x: side * apart, z }, y, 0.05, WHITE),
    ball({ x: side * apart * 1.05, z: z + 0.036 }, y + 0.004, 0.022, BLACK),
  ])

const plateColor = (i: number) => mixed(PEARL, ROSE, (i % 2) * 0.3 + i * 0.04)

/** On its feet. */
const walking = () => {
  const along = Array.from({ length: PLATES }, (_, i) => i)
  const plates = along.map((i) => {
    const share = (i + 0.5) / PLATES
    const wide = 0.19 * Math.sqrt(Math.sin(Math.PI * (0.14 + 0.74 * share)))
    // The upper half of a ball, each a little under the one before it.
    const shell = new SphereGeometry(1, 16, 7, 0, 2 * Math.PI, 0, Math.PI / 2)
      .scale(wide, wide * 0.95, 0.075)
      .rotateX(-0.22)
      .translate(0, 0.045, 0.25 - share * 0.5)
    return glazed(paint(shell, plateColor(i)))
  })
  const feet = along.flatMap((i) =>
    SIDES.map((side) => {
      const z = 0.21 - (i / PLATES) * 0.46
      return rod(
        [
          [side * 0.1, 0.07, z],
          [side * 0.19, 0.06, z],
          [side * 0.215, 0.012, z - 0.012],
        ],
        0.012,
        FEET,
      )
    }),
  )
  const feelers = SIDES.map((side) =>
    rod(
      [
        [side * 0.04, 0.12, 0.26],
        [side * 0.11, 0.2, 0.34],
        [side * 0.16, 0.16, 0.42],
      ],
      0.008,
      FEET,
    ),
  )
  return join([
    ...plates,
    ball({ x: 0, z: 0.23 }, 0.09, 0.085, PEARL, 0.85),
    ...eyes(0.15, 0.28, 0.055),
    ...[...feet, ...feelers],
  ])
}

/** All plates and nothing else, but for one eye that looks out. */
const curledUp = () => {
  const radius = 0.19
  const bands = Array.from({ length: PLATES }, (_, i) => {
    const share = Math.PI / PLATES
    const size = radius * (i % 2 ? 0.965 : 1)
    return glazed(
      paint(
        new SphereGeometry(size, 20, 3, 0, 2 * Math.PI, i * share, share)
          .rotateZ(Math.PI / 2)
          .translate(0, radius, 0),
        plateColor(i),
      ),
    )
  })
  return join([
    ...bands,
    ball({ x: 0.02, z: 0.172 }, radius + 0.04, 0.045, WHITE),
    ball({ x: 0.024, z: 0.207 }, radius + 0.044, 0.02, BLACK),
  ])
}

export const createPantryView = (stage: Stage) => {
  const { world, config, meshOf } = stage
  const group = new Group()
  const up = meshOf(walking(), "pantry, about")
  const ball = meshOf(curledUp(), "pantry, curled up")
  group.add(up, ball)
  const follow = createTrack(stage, config)
  return {
    group,
    show(frame: Frame, shown: readonly string[]) {
      const [before, now] = [frame.previous, frame.current].map(
        ({ town }: WholeState) => town?.events?.pantry,
      )
      const room = now && findRoom(world, now.place)
      const isSeen = room !== undefined && shown.includes(room)
      const isCurled = now?.does === "curls"
      up.visible = isSeen && !isCurled && now?.does !== "hides"
      ball.visible = isSeen && isCurled
      if (!now || !isSeen) return
      const at = follow(
        ...([frame, before?.place ?? now.place, now.place] as const),
        secondsOf(frame, config),
      )
      for (const each of [up, ball]) {
        each.position.set(at.x, at.ground, at.z)
        each.rotation.y = at.heading
      }
      // It ripples from side to side as it runs.
      up.rotation.z = 0.05 * Math.sin(at.walked * 14)
      // Curled up it isn't quite still.
      ball.rotation.z = 0.06 * Math.sin(secondsOf(frame, config) * 9)
    },
  }
}
