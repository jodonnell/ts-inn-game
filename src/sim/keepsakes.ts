import { BOX } from "./boxOnDesk"
import type { Config } from "./config"
import { heldOf, isHeldBy, without } from "./loose"
import { withChanged } from "./shared"
import { isInTalkingReach } from "./standing"
import type { GameState, Player } from "./state"
import type { World } from "./world"

/*
 * What Priscilla Oake gives away in the evening and wants back in the morning: see
 * priscilla.ts. They are carried and put down like all else, see litter.ts, by players and
 * by the guests who help themselves. The state has those that are out of her room.
 */

/** In the order in which she parts with them. */
export const KEEPSAKES = [
  ...(["teapot", "hatbox", "clock", "portrait", "silverCandlestick"] as const),
] as const
export type Keepsake = (typeof KEEPSAKES)[number]

/** What is left in the inn in a story of many days, and carried just like them: see stories/things.ts. */
export const STORY_THINGS = [
  "earring",
  "umbrella",
  "casserole",
  "suitcase",
] as const
export type StoryThing = (typeof STORY_THINGS)[number]

/** All that is kept among them, with a box that has somebody's mother in it: see mothersBox.ts. */
export type Kept = Keepsake | StoryThing | "box"

const PREFIX = "keepsake-"

/** There is one of each, so what it is makes its id. */
export const keepsakeIdOf = (kind: Exclude<Kept, "box">): string =>
  `${PREFIX}${kind}`
export const thingIdOf = (thing: StoryThing): string => keepsakeIdOf(thing)

const isGivenAway = (id: string) => id !== BOX && !storyThingOf(id)

/** All of what a guest gives away, without the box, and what is left in a story. */
export const givenAway = (
  keepsakes: GameState["keepsakes"],
): GameState["keepsakes"] =>
  Object.keys(keepsakes).every(isGivenAway)
    ? keepsakes
    : Object.fromEntries(
        Object.entries(keepsakes).filter(([id]) => isGivenAway(id)),
      )

/** And only those. */
export const notGivenAway = (
  keepsakes: GameState["keepsakes"],
): GameState["keepsakes"] =>
  Object.fromEntries(
    Object.entries(keepsakes).filter(([id]) => !isGivenAway(id)),
  )

/** What one is by its id, or undefined for anything else. */
export const keepsakeOf = (id: string): Kept | undefined =>
  id === BOX
    ? "box"
    : [...KEEPSAKES, ...STORY_THINGS].find((kind) => keepsakeIdOf(kind) === id)

/** What is left in a story, by its id, or undefined for what she gave away, or anything else. */
export const storyThingOf = (id: string): StoryThing | undefined =>
  STORY_THINGS.find((thing) => thingIdOf(thing) === id)

/** What a tap beside her does in the morning, with one of them in hand. */
export type GiveKeepsakeTap = Readonly<{
  kind: "giveKeepsake"
  id: string
  /** Who she is. */
  guest: string
}>

/** That tap, if a player has one in hand, and she is near and wants it back by now. */
export const giveKeepsakeTapOf = (
  world: World,
  { keepsakes, priscilla, guests }: GameState,
  { id: playerId, place }: Player,
  config: Config,
): GiveKeepsakeTap | null => {
  const [id] = heldOf(givenAway(keepsakes), playerId) ?? []
  if (id === undefined || !priscilla?.wants) return null
  const her = guests.find((guest) => guest.id === priscilla.guest)
  return her && isInTalkingReach(world, place, her, config)
    ? { kind: "giveKeepsake", id, guest: her.id }
    : null
}

/** The state once she has it back, in this step, if the player still had it. */
export const giveKeepsake = <T extends Pick<GameState, "keepsakes" | "guests">>(
  state: T,
  { id, guest }: GiveKeepsakeTap,
  playerId: string,
  since: number,
): T => {
  const { keepsakes, guests } = state
  if (!Object.hasOwn(keepsakes, id) || !isHeldBy(keepsakes[id], playerId))
    return state
  return {
    ...state,
    keepsakes: without(keepsakes, id),
    guests: withChanged(guests, guest, (her) => ({
      ...her,
      says: { line: "hasOneBack", since },
    })),
  }
}
