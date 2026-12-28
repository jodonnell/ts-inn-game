import { TOWN_CONFIG } from "@/src/game/sim/config"
import { needsOf, type Need } from "@/src/game/sim/projects"
import type { WholeState } from "@/src/game/sim/state"
import { packAtHome } from "@/src/game/sim/storeroom"
import { isInOpening } from "@/src/game/sim/stepTown"
import type { Config } from "@/src/sim/config"
import { placeOfWork, projectsOf, type ProjectId } from "@/src/sim/projects"
import { isNear } from "@/src/sim/reach"
import { worldOf } from "@/src/sim/wings"
import { findRoom, middleOf, type Rect, type World } from "@/src/sim/world"
import { HEAD_HEIGHT } from "@/src/ui/Floating"

/* What is shown of something that is to be built, at the thing itself. */

export type ProjectShown = Readonly<{
  id: ProjectId
  stage: number
  at: Rect
  /** What the stage takes, and how much of that there is, up to what it takes. */
  needs: readonly Need[]
  /** They have some of what is missing with them, which isn't the inn's yet. */
  isInPack?: true
}>

/** How far up over it that is: the scrubber gets higher with what is built on top of it. */
export const heightOver = (id: ProjectId): number =>
  id === "scrubber" ? 2.4 : HEAD_HEIGHT

/** From how far one sees it in the hallway, in tiles. In the kitchen one does from anywhere. */
const SEES = 2.5

/** All that is by a player and lacks something, or hasn't been begun. */
export const projectsShownTo = (
  inn: World,
  state: WholeState,
  playerId: string,
  config: Config = TOWN_CONFIG,
): readonly ProjectShown[] => {
  const { town, players } = state
  if (isInOpening(town)) return []
  const own = players.find(({ id }) => id === playerId)
  if (!town || town.night || !own || own.inBed !== undefined) return []
  const world = worldOf(inn, state)
  const here = findRoom(world, own.place)
  return projectsOf(state).flatMap(([id, { stage, paid }]) => {
    const at = placeOfWork(world, id, stage, config)
    if (paid || !at || findRoom(world, middleOf(at)) !== here) return []
    const far = SEES * config.unitsPerTile
    if (here !== world.kitchen && !isNear(own.place, at, far)) return []
    const needs = needsOf(town, id, stage, config).map((need) => ({
      ...need,
      has: Math.min(need.has, need.takes),
    }))
    const isInPack = needs.some(
      ({ what, has, takes }) =>
        has < takes &&
        packAtHome(town, playerId).some((each) => each.what === what),
    )
    return [{ id, stage, at, needs, ...(isInPack && { isInPack }) }]
  })
}
