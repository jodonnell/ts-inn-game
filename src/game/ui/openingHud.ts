import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import {
  aimOf,
  openingActOf,
  type OpeningAct,
} from "@/src/game/sim/openingActs"
import type { WholeState } from "@/src/game/sim/state"
import { momentOf } from "@/src/shared/sim/state"
import { DAY } from "@/src/outside/town/sim/hours"
import { isInStreet, type World } from "@/src/sim/world"

/* What is to be shown over the opening, worked out from the state: see opening.ts in sim. */

export type OpeningHud = Readonly<{
  /** They wake up, and see through their eyes as these open. */
  areEyesOpening: boolean
  /** How it is skipped, or that the other one still has to ask for it, or has done so. */
  skip: "how" | "waits" | "friendAsks" | null
  /** The picture is on its way out to the sign, and the name of the game comes. */
  title: "comes" | "named" | "fades" | null
  /** One of two is out in the street and waits, and in how many seconds both go. */
  waits: Readonly<{ isOwn: boolean; seconds: number }> | null
  /** What E does. */
  prompt: OpeningAct | null
  /** Where they are to go, for who has been astray for a while. */
  astray: NonNullable<ReturnType<typeof aimOf>>["is"] | "here" | null
}>

/** For how many steps they have been at the part of the opening where they are. */
export const stepsSince = (state: WholeState): number =>
  momentOf(state) - (state.town?.opening?.since ?? momentOf(state))

/** Who of the two waits for the other, if either does. */
const waitsIn = (
  world: World,
  state: WholeState,
  own: WholeState["players"][number] | undefined,
): OpeningHud["waits"] => {
  const { opening, night } = state.town!
  const since = opening!.waits
  if (since === undefined || night || !own || state.players.length < 2)
    return null
  const left = Math.max(0, DAY.waits - (momentOf(state) - since))
  const seconds = Math.ceil(left / TOWN_CONFIG.stepsPerSecond)
  return { isOwn: isInStreet(world, own.place), seconds }
}

const titleAt = (steps: number): NonNullable<OpeningHud["title"]> => {
  if (steps < OPENING.title.named) return "comes"
  return steps < OPENING.title.fades ? "named" : "fades"
}

export const openingHudOf = (
  world: World,
  state: WholeState,
  playerId: string,
): OpeningHud | null => {
  const { opening, night } = state.town ?? {}
  if (!opening) return null
  const { at, since, skips, nearest } = opening
  const own = state.players.find(({ id }) => id === playerId)
  const waits = waitsIn(world, state, own)
  const isAstray =
    nearest &&
    !night &&
    !waits &&
    momentOf(state) - nearest.since >= OPENING.astray
  const aim = aimOf(world, opening)?.is
  const isThere = aim === "things" && nearest?.doors === 0
  const isAsked = skips.includes(playerId)
  return {
    areEyesOpening: at === "wakes",
    // The title is over by any press, and soon by itself.
    skip: isAsked
      ? "waits"
      : skips.length > 0
        ? "friendAsks"
        : at === "title"
          ? null
          : "how",
    title: at === "title" ? titleAt(momentOf(state) - since) : null,
    waits,
    prompt: own && !night ? openingActOf(world, state, own) : null,
    astray: !isAstray ? null : isThere ? "here" : (aim ?? null),
  }
}
