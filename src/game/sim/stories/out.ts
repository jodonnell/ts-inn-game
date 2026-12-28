import type { LootId } from "@/src/outside/town/sim/place"
import { whatIn } from "@/src/outside/town/sim/packing"
import type { Errand, Night } from "@/src/outside/town/sim/state"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withTips } from "../barter"
import { isAnywhere } from "../projects"
import type { Town, WholeState } from "../state"
import { spotIn } from "./places"
import { stepOf, STORY_IDS } from "./residents"
import type { Stories, StoryId } from "./state"

/* What the stories have to do with the street, while somebody is out there. */

/** Whether there is one of these anywhere, at the inn or out there, or in a suitcase lost tonight. */
const isAround = (town: Town, night: Night, what: LootId): boolean =>
  isAnywhere(town, what) ||
  Object.values(night.packs).some((pack) => whatIn(pack).includes(what)) ||
  [...night.bags, ...town.bags].some((bag) => bag.what.includes(what)) ||
  Object.values(night.drops ?? {}).some((drop) => drop.what === what) ||
  Object.values(night.lies).some((all) => all.includes(what))

/** What each of them waits for whom somebody has heard out. */
const waitedFor = ({ residents }: Stories) =>
  STORY_IDS.flatMap((id) => {
    const { step, does } = residents[id] ?? {}
    const is = does === "waits" ? stepOf(id, step!) : undefined
    return is ? [{ id, ...is }] : []
  })

/** The state in which what they want lies out there, or can be left there, and with what somebody has left. */
export const withStoriesOut = (
  state: WholeState,
  config: Config,
): WholeState => {
  const { town } = state
  const { night, stories } = town ?? {}
  if (!town || !night || !stories || night.first) return state
  const map = mapOf(town.map)
  let next = night
  let { residents } = stories
  const errands: Errand[] = [...(night.errands ?? [])]
  for (const { id, does, what, place } of waitedFor(stories)) {
    const spot = spotIn(map, place)?.id
    if (spot === undefined) continue
    if (does === "fetch") {
      if (!isAround(town, next, what)) next = withTips(next, [{ spot, what }])
      continue
    }
    const errand = errands.find((each) => each.what === what)
    if (!errand) errands.push({ what, spot })
    else if (errand.leftAt !== undefined)
      residents = { ...residents, [id]: leftOn(state, stories, id, config) }
  }
  const isMore = errands.length > (night.errands?.length ?? 0)
  if (next === night && residents === stories.residents && !isMore) return state
  return {
    ...state,
    town: {
      ...town,
      stories: { ...stories, residents },
      night: isMore ? { ...next, errands } : next,
    },
  }
}

/** One of them whose thing stands there now: told of at once, if nothing is to come of it yet. */
const leftOn = (
  state: WholeState,
  { residents }: Stories,
  id: StoryId,
  config: Config,
) => {
  const { step } = residents[id]!
  const is = stepOf(id, step)!
  const isAnswered = is.does === "carry" && is.answers === 0
  return {
    ...{ step, since: todayOf(state, config) },
    does: isAnswered ? ("answers" as const) : ("left" as const),
  }
}
