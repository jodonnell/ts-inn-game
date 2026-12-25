import { hasCertificate } from "@/src/sim/inspector"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { GILT } from "./paintings"
import { block, join, polished } from "./shapes"
import type { Stage } from "./stage"
import { putOnWall } from "./windowsAndLamps"

/*
 * The certificate of the health inspector, on the left wall of the lobby, behind the desk.
 * It is made at the start, and shown while the inn has it: see inspector.ts in src/sim.
 */

export const CERTIFICATE = "certificate"

const PAPER = 0xfbf4df
const INK = 0x4a4038
const SEAL = 0xb2403a

/** In a frame, with a heading, some lines and a seal, around the middle of it on the floor. */
const certificate = () => {
  const [low, high, wide] = [1.15, 0.52, 0.68]
  const line = (width: number, up: number) =>
    block(
      { x: -width / 2, z: 0.03, width, depth: 0.006 },
      ...([low + up, 0.022, INK, 0] as const),
    )
  return join([
    polished(
      block(
        { x: -wide / 2, z: 0, width: wide, depth: 0.03 },
        ...([low, high, GILT] as const),
      ),
    ),
    block(
      { x: -wide / 2 + 0.05, z: 0.02, width: wide - 0.1, depth: 0.012 },
      ...([low + 0.05, high - 0.1, PAPER, 0] as const),
    ),
    line(0.42, 0.38),
    line(0.3, 0.31),
    line(0.36, 0.26),
    block(
      { x: 0.1, z: 0.03, width: 0.1, depth: 0.01 },
      ...([low + 0.1, 0.1, SEAL] as const),
    ),
  ])
}

/** Has it hang there or not, by the state. It is never seen in an inn without a counter. */
export const createCertificateView = ({
  world,
  roomOf,
  materialOf,
  meshOf,
}: Stage) => {
  const { behind } = world.counter ?? {}
  const map = roomAt(world, world.desk)
  const [floor] = world.rooms[map].floors
  const mesh =
    behind &&
    meshOf(
      putOnWall(certificate(), {
        ...{ x: floor.x, y: behind.y + behind.height / 2, facing: "east" },
      }),
      ...([CERTIFICATE, materialOf(map)] as const),
    )
  if (mesh) {
    mesh.visible = false
    roomOf(map).group.add(mesh)
  }
  return (state: Pick<GameState, "inspections">) => {
    if (mesh) mesh.visible = hasCertificate(state)
  }
}
