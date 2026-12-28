import { Color, Group, MeshBasicMaterial } from "three"
import { areaOf } from "@/src/render/areas"
import { lightsAt } from "@/src/render/powerCut"
import type { MoreGlow, MoreView, Stage } from "@/src/render/stage"
import { besideBeds } from "@/src/game/sim/places"
import type { WholeState } from "@/src/game/sim/state"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { ball, block, glazed } from "@/src/shared/render/shapes"
import { roomAt } from "@/src/sim/world"
import { OPENING } from "../sim/config"

/*
 * A night light in its socket beside the bed. All else is dark while the players sleep, as the
 * opening begins, and it goes out as the power does: see opening.ts in sim.
 */

const LIGHT = { color: 0xffa14e, strength: 5, reach: 6.5 }
const [PLATE, OFF] = [0xe8dcc4, new Color(0x5a4a3c)]
/** So far to the right of the nightstand, and over the floor. */
const HANGS = { aside: 0.38, up: 0.42 }

/** How bright it is so many steps into the opening: it sags twice, surges and is gone. */
const levelAt = (steps: number, isCalm: boolean): number =>
  steps < OPENING.fails
    ? 1
    : lightsAt({ out: OPENING.fails, work: 0 }, steps, isCalm).lamps

export const createNightLight = (stage: Stage): MoreView => {
  const group = new Group()
  const { world, config } = stage
  const [bed] = besideBeds(world)
  const room = bed && roomAt(world, bed)
  const stand =
    room &&
    world.rooms[room].furniture.find(({ kind }) => kind === "nightstand")
  if (!stand) return { mesh: group, show() {} }
  const { x: left, z: wall, width } = areaOf(stand, config)
  const x = left + width + HANGS.aside
  const plate = { x: x - 0.06, z: wall, width: 0.12, depth: 0.03 }
  const lit = new MeshBasicMaterial()
  const shade = readyMesh(
    ball({ x, z: wall + 0.07 }, HANGS.up + 0.05, 0.06, 0xffffff),
    ...([lit, "shade of the night light"] as const),
  )
  group.add(
    stage.meshOf(
      glazed(block(plate, HANGS.up - 0.08, 0.2, PLATE, 0.01)),
      "night light",
    ),
    shade,
  )
  let glows: readonly MoreGlow[] = []
  return {
    mesh: group,
    show(state: WholeState, shown, { frame, isCalm }) {
      group.visible = shown.includes(room)
      const { at, since = 0 } = state.town?.opening ?? {}
      const steps = state.step + frame.alpha - since
      const level = at === "wakes" ? levelAt(steps, isCalm) : 0
      lit.color.copy(OFF)
      if (level > 0) lit.color.set(LIGHT.color).multiplyScalar(2.6 * level)
      glows =
        level > 0
          ? [
              {
                ...{ ...LIGHT, map: room },
                at: { x, y: HANGS.up + 0.1, z: wall + 0.35 },
                strength: LIGHT.strength * level,
              },
            ]
          : []
    },
    glows: () => glows,
  }
}
