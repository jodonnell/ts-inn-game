import { mapOf } from "@/src/outside/town/sim/theMap"
import type { StoryThing } from "@/src/outside/town/sim/storyThings"
import { placeNameOf } from "@/src/outside/town/ui/townHud"
import { isAnywhere } from "@/src/game/sim/projects"
import type { Town } from "@/src/game/sim/state"
import { spotIn } from "@/src/game/sim/stories/places"
import { REGULAR_IDS, REGULARS } from "@/src/game/sim/stories/regulars"
import { stepOf, STORY_IDS } from "@/src/game/sim/stories/residents"
import type { RegularId } from "@/src/game/sim/stories/state"

/* What the slip says of what those want who live here, once somebody has heard them out. */

export type WishShown = Readonly<{
  what: StoryThing
  /** Where it lies, or is to be taken. */
  place: string | null
  /** It has been fetched, and only has to be given to them. */
  isHere: boolean
  /** It is still with them, as there is no room for it. */
  isKept: boolean
}>

/** Which guests who come back wait for what they want, once somebody has heard them out. */
export const wantingOf = ({ stories }: Town): readonly RegularId[] =>
  REGULAR_IDS.filter((id) => {
    const { does, got, heard, hasRoom } = stories?.regulars?.[id] ?? {}
    if (does !== "here" || !heard?.includes("Hello") || got === "no")
      return false
    // For as long as they are there, it can still go wrong.
    return got === undefined || (REGULARS[id].wants === "light" && !!hasRoom)
  })

export const wishesOf = (town: Town): readonly WishShown[] =>
  STORY_IDS.flatMap((id) => {
    const { step, does, keeps } = town.stories?.residents[id] ?? {}
    const is = does === "waits" ? stepOf(id, step!) : undefined
    if (!is) return []
    const map = mapOf(town.map)
    const spot = spotIn(map, is.place)
    return {
      what: is.what,
      place: spot ? placeNameOf(map, spot) : null,
      isHere: is.does === "fetch" && isAnywhere(town, is.what),
      isKept: keeps === true,
    }
  })
