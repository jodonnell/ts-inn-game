import type { WholeState } from "@/src/game/sim/state"
import { roomAt } from "@/src/sim/world"
import { TOPS } from "@/src/render/furniture"
import {
  ball,
  block,
  glazed,
  join,
  spindle,
  varnished,
} from "@/src/shared/render/shapes"
import type { MoreView, Stage } from "@/src/render/stage"

/* The stuffed trout from the town: on a plaque that stands on the front desk, and looks at one. */

const [BACK, BELLY, FIN, OAK] = [0x6f8f5a, 0xe9b9a0, 0xb4552f, 0x6b3f22]
/** How high the fish hangs on its plaque. */
const UP = 0.33

/** A fin or half a tail: a thin block, tipped about where it grows. */
const fin = (x: number, y: number, long: number, wide: number, tip: number) =>
  block(
    { x: 0, z: -0.012, width: long, depth: 0.024 },
    ...([-wide / 2, wide, FIN] as const),
  )
    .rotateZ(tip)
    .translate(x, y, 0.07)

const trout = () =>
  join([
    varnished(
      block(
        { x: -0.42, z: -0.05, width: 0.84, depth: 0.07 },
        ...([0.05, 0.54, OAK] as const),
      ),
    ),
    varnished(
      block(
        { x: -0.3, z: -0.1, width: 0.6, depth: 0.2 },
        ...([0, 0.06, OAK] as const),
      ),
    ),
    // Its head is on the left, bent a bit up as if it had just been told something.
    glazed(
      spindle(
        { x: 0, z: 0 },
        [
          ...([
            [0, -0.32],
            [0.05, -0.3],
            [0.1, -0.2],
          ] as const),
          ...([
            [0.12, -0.06],
            [0.1, 0.1],
            [0.045, 0.24],
            [0, 0.27],
          ] as const),
        ],
        ...([BACK, 16] as const),
      )
        .rotateZ(-Math.PI / 2)
        .scale(1, 1, 0.6)
        .translate(0, UP, 0.07),
    ),
    glazed(
      ball({ x: 0, z: 0 }, 0, 0.1, BELLY)
        .scale(2.1, 0.75, 0.62)
        .translate(-0.05, UP - 0.035, 0.075),
    ),
    ...[fin(0.22, UP, 0.17, 0.07, 0.65), fin(0.22, UP, 0.17, 0.07, -0.65)],
    ...[fin(-0.02, UP + 0.1, 0.16, 0.07, 0.3)],
    glazed(ball({ x: -0.2, z: 0.12 }, UP + 0.035, 0.042, 0xfdf6e3)),
    glazed(ball({ x: -0.2, z: 0.152 }, UP + 0.035, 0.02, 0x14100e)),
  ])

/** Between the register and the bell, as shares of the desk's length and depth. */
const ON_DESK = { along: 0.475, across: 0.3 }

export const createTrophyView = ({
  world,
  config,
  meshOf,
}: Stage): MoreView => {
  const room = roomAt(world, world.desk)
  const desk = world.rooms[room].furniture.find(({ kind }) => kind === "desk")
  const mesh = meshOf(trout().scale(1.3, 1.3, 1.3), "trophy")
  mesh.visible = false
  if (desk)
    mesh.position.set(
      (desk.x + desk.width * ON_DESK.along) / config.unitsPerTile,
      TOPS.desk,
      (desk.y + desk.height * ON_DESK.across) / config.unitsPerTile,
    )
  return {
    mesh,
    show({ town }: WholeState, shown: readonly string[]) {
      const isHome = (town?.stock.trophy ?? 0) > 0
      mesh.visible = isHome && desk !== undefined && shown.includes(room)
    },
  }
}
