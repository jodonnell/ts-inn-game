import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { FetchedThing } from "@/src/outside/town/sim/storyThings"
import { isAsleep } from "@/src/sim/beds"
import { todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Player } from "@/src/sim/state"
import { findRoom, type World } from "@/src/sim/world"
import { FAVORS } from "../favors"
import { sleeps } from "../residents"
import type { WholeState } from "../state"
import { handedOver, hasAtHand } from "../storeroom"
import { STORIES, STORY_IDS } from "./residents"
import type { RegularId, StoryId } from "./state"
import { storyGiven, wantedBy } from "./step"
import { withRegular } from "./visits"

/** What E gives to somebody beside a player who has waited for it. */
export type StoryGift =
  | Readonly<{ story: StoryId; what: FetchedThing }>
  | Readonly<{ regular: RegularId; what: "blanket" }>

/** Whether a player is beside Judith with the blanket that she would like for Leonard. */
const blanketFor = (
  world: World,
  state: WholeState,
  { id, place }: Pick<Player, "id" | "place">,
  config: Config,
): boolean => {
  const { guest, got } = state.town!.stories?.regulars?.judith ?? {}
  const at = state.guests.find((each) => each.id === guest)
  return (
    at !== undefined &&
    got === undefined &&
    at.room !== null &&
    at.plan !== "out" &&
    !isAsleep(at) &&
    farBetween(at.place, place) <= FAVORS.near * config.unitsPerTile &&
    findRoom(world, at.place) === findRoom(world, place) &&
    hasAtHand(state.town!, id, "blanket")
  )
}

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
  const isWanted = blanketFor(world, state, { id, place }, config)
  return isWanted ? { regular: "judith", what: "blanket" } : null
}

/** The state once they have it, and say so. */
export const giveStory = (
  state: WholeState,
  playerId: string,
  gift: StoryGift,
  config: Config,
): WholeState => {
  const left = handedOver(state.town!, playerId, gift.what)
  if (!left) return state
  if ("regular" in gift) {
    const { guest: who } = left.stories!.regulars![gift.regular]!
    const line = "judithGets" as const
    const talk = { who: who!, line, page: 0 }
    const town = withRegular(left, gift.regular, { got: "yes" })
    const talks = { ...town.talks, [playerId]: talk }
    return { ...state, town: { ...town, talks } }
  }
  const { story } = gift
  const { town, line } = storyGiven(left, story, todayOf(state, config))
  const { who } = STORIES[story]
  const talks = { ...town.talks, [playerId]: { who, line, page: 0 } }
  return { ...state, town: { ...town, talks } }
}
