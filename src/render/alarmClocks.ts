import type { BufferGeometry, Mesh } from "three"
import { clockSpots } from "@/src/sim/alarmClocks"
import { middleOf, roomAt } from "@/src/sim/world"
import type { Frame } from "./frame"
import { RUG_HEIGHT } from "./rugs"
import {
  ball,
  block,
  BRASS,
  glazed,
  join,
  polished,
  post,
  rod,
  spindle,
  type Corner,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * The alarm clocks of Kevin Strand on the floor, and how the one that rings hops about.
 * They are larger than life, to be told apart from afar.
 */

const ENAMEL = 0xc8402f
const DIAL = 0xfdf6e3
const INK = 0x2b2320
/** How high the middle of the dial is, and how wide the case. */
const MIDDLE = 0.27
const HALF = 0.2

const CASE: readonly Corner[] = [
  [0, -0.09],
  [HALF - 0.02, -0.09],
  [HALF, -0.07],
  [HALF, 0.07],
  [HALF - 0.025, 0.09],
  [HALF - 0.035, 0.075],
]
const FACE: readonly Corner[] = [
  [HALF - 0.03, 0.074],
  [0, 0.074],
]

/** From the middle of its foot: a round case on two feet, with two bells on top. */
export const alarmClock = (): BufferGeometry => {
  const upright = (shape: BufferGeometry) =>
    shape.rotateX(Math.PI / 2).translate(0, MIDDLE, 0)
  const hand = (long: number, wide: number, turn: number) =>
    block(
      { x: -wide / 2, z: 0.078, width: wide, depth: 0.006 },
      ...([0, long, INK, 0] as const),
    )
      .rotateZ(turn)
      .translate(0, MIDDLE, 0)
  return join([
    glazed(upright(spindle({ x: 0, z: 0 }, CASE, ENAMEL, 24))),
    upright(spindle({ x: 0, z: 0 }, FACE, DIAL, 24)),
    hand(0.09, 0.026, -0.9),
    hand(0.135, 0.018, 0.7),
    ...[-0.12, 0.12].flatMap((x) => [
      polished(post({ x, z: 0 }, 0.02, 0.02, 0, 0.13, BRASS)),
      polished(ball({ x, z: 0 }, MIDDLE + HALF + 0.03, 0.075, BRASS, 0.75)),
    ]),
    // The handle, with the hammer under it
    polished(
      rod(
        [
          [-0.1, MIDDLE + HALF + 0.05, 0],
          [0, MIDDLE + HALF + 0.17, 0],
          [0.1, MIDDLE + HALF + 0.05, 0],
        ],
        ...([0.014, BRASS] as const),
      ),
    ),
  ])
}

/** How far it turns and tilts, in radians, and hops, in tiles, so many times a second. */
const SHAKE = { turn: 0.22, tilt: 0.16, up: 0.09, perSecond: 7 }

/** Shows each where it stands, while Kevin or the one that he left is there. */
export const createAlarmClockViews = (stage: Stage) => {
  const { config, inn, meshOf, materialOf } = stage
  const shape = alarmClock()
  const meshes = config.troubles.alarms.hours.map((_, i): Mesh => {
    const mesh = meshOf(shape, `alarm clock ${i}`)
    mesh.visible = false
    inn.add(mesh)
    return mesh
  })
  return (
    { current, alpha }: Frame,
    shown: readonly string[],
    own: string,
    isCalm: boolean,
  ) => {
    const { clocks, step } = current
    const spots = clocks ? clockSpots(stage.world, clocks.room, config) : []
    meshes.forEach((mesh, i) => {
      const spot = spots[i]
      const isThere = spot && (!clocks?.hasLeft || i === meshes.length - 1)
      const room = spot && roomAt(stage.world, middleOf(spot))
      mesh.visible = Boolean(isThere) && shown.includes(room)
      if (!mesh.visible) return
      mesh.material = materialOf(room)
      mesh.castShadow = room === own
      mesh.position.copy(toSpace(middleOf(spot), RUG_HEIGHT, config))
      // A little askew, each its own way
      mesh.rotation.set(0, 0.25 * Math.sin(5 * i), 0)
      const since = clocks?.all[i].rings
      if (since === undefined) return
      if (isCalm) {
        // It leans, so that one can still tell which it is.
        mesh.rotation.z = SHAKE.tilt
        return
      }
      const seconds = (step + alpha - since) / config.stepsPerSecond
      const phase = 2 * Math.PI * SHAKE.perSecond * seconds
      mesh.rotation.y += SHAKE.turn * Math.sin(phase / 3)
      mesh.rotation.z = SHAKE.tilt * Math.sin(phase)
      mesh.position.y += SHAKE.up * Math.abs(Math.sin(phase / 2))
    })
  }
}
