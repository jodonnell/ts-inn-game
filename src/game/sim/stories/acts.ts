import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { FetchedThing } from "@/src/outside/town/sim/storyThings"
import { todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Player } from "@/src/sim/state"
import { findRoom, type World } from "@/src/sim/world"
import { FAVORS } from "../favors"
import { sleeps } from "../residents"
import type { WholeState } from "../state"
import { handedOver, hasAtHand } from "../storeroom"
import { STORIES, STORY_IDS } from "./residents"
import type { StoryId } from "./state"
import { storyGiven, wantedBy } from "./step"

/** What E gives to somebody beside a player who has waited for it. */
export type StoryGift = Readonly<{ story: StoryId; what: FetchedThing }>

export const storyGiftOf = (
  world: World,
  state: WholeState,
  { id, place }: Player,
  config: Config,
): StoryGift | null => {
  const town = state.town!
  for (const story of STORY_IDS) {
    const what = wantedBy(town, story)
    if (!what || !hasAtHand(town, id, what)) continue
    const { who } = STORIES[story]
    const at = town.residents[who]?.place
    if (
      at &&
      farBetween(at, place) <= FAVORS.near * config.unitsPerTile &&
      findRoom(world, at) === findRoom(world, place) &&
      !sleeps(world, state, who, config)
    )
      return { story, what }
  }
  return null
}

/** The state once they have it, and say so. */
export const giveStory = (
  state: WholeState,
  playerId: string,
  { story, what }: StoryGift,
  config: Config,
): WholeState => {
  const left = handedOver(state.town!, playerId, what)
  if (!left) return state
  const { town, line } = storyGiven(left, story, todayOf(state, config))
  const { who } = STORIES[story]
  const talks = { ...town.talks, [playerId]: { who, line, page: 0 } }
  return { ...state, town: { ...town, talks } }
}
