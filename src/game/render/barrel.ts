import { Group } from "three"
import { levelOf } from "@/src/game/sim/barrel"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { changing } from "@/src/render/changing"
import { partOf, PARTS } from "@/src/render/projectParts"
import {
  filteredWith,
  levelTubeOf,
  mendedWith,
  waterInTube,
} from "@/src/render/rainBarrel"
import type { MoreView, Stage } from "@/src/render/stage"
import { pieceIn } from "./generator"

/* What was built of the rain barrel by now, at its tap in the manager's room, and how full it is. */

/** How many parts are there of each of its two stages. */
const partsOf = ({ projects, town }: WholeState): readonly [number, number] => {
  const project = projects?.barrel
  if (!project) return town?.barrel ? [PARTS, PARTS] : [0, 0]
  // What is worked on is there once that part is done.
  const done = Math.max(0, partOf("barrel", project, TOWN_CONFIG) - 1)
  return project.stage === 0 ? [done, 0] : [PARTS, done]
}

export const createBarrelView = (stage: Stage): MoreView => {
  const group = new Group()
  const found = pieceIn(stage, "barrel")
  if (!found) return { mesh: group, show: () => {} }
  const { room, area } = found
  const showMended = changing(stage, room, "barrel, mended", group)
  const showFilter = changing(stage, room, "barrel, filter", group)
  const water = stage.meshOf(waterInTube(area), "water in the barrel")
  const { bottom, height } = levelTubeOf(area)
  water.position.y = bottom
  group.add(water)
  return {
    mesh: group,
    show(state: WholeState, shown: readonly string[]) {
      group.visible = state.town !== undefined && shown.includes(room)
      if (!group.visible) return
      const [mended, filter] = partsOf(state)
      showMended(mended > 0 ? `${mended}` : "", () => mendedWith(area, mended))
      showFilter(filter > 0 ? `${filter}` : "", () =>
        filteredWith(area, filter),
      )
      const level = levelOf(state) ?? 0
      water.visible = level > 0
      if (level > 0) water.scale.y = height * level
    },
  }
}
