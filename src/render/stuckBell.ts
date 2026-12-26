import type { BufferGeometry } from "three"
import { bellAreaOf, STUCK_BELL } from "@/src/sim/stuckBell"
import { middleOf, roomAt } from "@/src/sim/world"
import type { Frame } from "./frame"
import { TOPS } from "./furniture"
import { block, join } from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"
import { jobOf } from "./workSpots"

/*
 * What is seen of the bell of the desk while it is stuck: rays over it at each ding, and
 * none while somebody holds it still. See src/sim/stuckBell.ts.
 */

const BRIGHT = 0xffe27a
/** Each ray, in tiles: how far from the bell it begins, how long and how thick it is. */
const RAY = { from: 0.2, long: 0.2, thick: 0.045 }
/** Which way they go, in radians from straight up. */
const TURNS = [-1.3, -0.65, 0, 0.65, 1.3]
/** How high the middle of the bell is over the desk, in tiles. */
const BELL_HEIGHT = 0.08
/** How long they are there at each ding, in seconds, and how small they are at first. */
const SHOWS = 0.5
const GROWS_FROM = 0.6

/** All rays, around the middle of the bell. */
const rays = (): BufferGeometry =>
  join(
    TURNS.map((turn) =>
      block(
        {
          ...{ x: -RAY.thick / 2, z: -RAY.thick / 2 },
          ...{ width: RAY.thick, depth: RAY.thick },
        },
        ...([RAY.from, RAY.long, BRIGHT, 0] as const),
      ).rotateZ(turn),
    ),
  )

/** The rays over the bell, if the inn has one. */
export const createStuckBellView = (stage: Stage, map: string) => {
  const { config, roomOf, materialOf, meshOf } = stage

  if (map !== roomAt(stage.world, stage.world.desk)) return undefined
  const area = bellAreaOf(stage.world, config)
  if (!area) return undefined
  const mesh = meshOf(rays(), "ringing", materialOf(map))
  mesh.castShadow = false
  const { x, y, z } = toSpace(middleOf(area), TOPS.desk + BELL_HEIGHT, config)
  mesh.position.set(x, y, z)
  mesh.visible = false
  roomOf(map).group.add(mesh)
  return ({ current, alpha }: Frame, isCalm: boolean) => {
    const { bell, players, step } = current
    const { every } = config.stuckBell.rings
    const steps = bell ? (step + alpha - bell.since) % every : 0
    const seconds = steps / config.stepsPerSecond
    mesh.visible =
      bell !== null &&
      seconds < SHOWS &&
      !players.some(
        (player) =>
          jobOf(stage.world, current, player, config)?.id === STUCK_BELL,
      )
    const grown = isCalm ? 1 : Math.min(1, (2 * seconds) / SHOWS)
    mesh.scale.setScalar(GROWS_FROM + (1 - GROWS_FROM) * grown)
  }
}
