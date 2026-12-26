import { timeOf, todayOf } from "../clock"
import type { Config } from "../config"
import { isHiredOn } from "../hiring"
import { nearestInReach } from "../reach"
import type { GameState } from "../state"
import { roomAt, type World } from "../world"
import { beatOf, underWay, withDeed } from "./deeds"
import { beginWords, haveWords } from "./quarrels"
import { withoutTelling, withTelling } from "./staff"
import type { Inn } from "./story"
import { overNextDay } from "./suits"
import { toolsIn } from "./things"

/*
 * The two ends of the story of Sally and Lyle. If he stays, they take their breaks together out
 * front from then on, which take longer: see maid.ts and handyman.ts. If he doesn't, he comes
 * by once more for his tools, she goes out to smoke, and calls him what she calls everybody
 * else. He leaves his comb.
 */

type Has = Pick<GameState, "stories">

/** Whether they take their breaks together. */
export const areFriendly = (state: Has): boolean =>
  beatOf(state, "sally-5-stays") !== undefined

/** The day as of which he can come for his tools, or null if he works there or never began to cook up a story. */
export const leftFrom = ({ state, day }: Inn): number | null => {
  const offer = beatOf(state, "sally-4")
  const isFed = beatOf(state, "sally-3")?.over && (!offer || offer.over)
  const last = state.handyman?.hired.at(-1)
  if (!isFed || areFriendly(state) || last === undefined) return null
  return isHiredOn(state, day) ? null : last + 1
}

/** The state as he comes for them, though he isn't hired. */
export const startLeaving = (state: GameState, config: Config): GameState => {
  const { handyman } = state
  if (!handyman) return state
  const from = Math.floor(timeOf(state, config))
  const until = from + config.stories.sally.fetches
  return { ...state, handyman: { ...handyman, shift: { from, until } } }
}

/** Where he is off to on that day, if it is that: to his tools, to wait for her, or home. */
export const lastWayOf = (
  state: Pick<GameState, "stories" | "maid">,
): "tools" | "waits" | "home" | undefined => {
  const beat = underWay(state, "sally-5-leaves")
  if (!beat) return undefined
  if (!beat.did.includes("toolsFetched")) return "tools"
  return beat.did.includes("goodbye") || !state.maid.here ? "home" : "waits"
}

/** The room in which his tools are. */
export const toolRoom = (world: World): string | undefined =>
  Object.keys(world.rooms).find((room) => toolsIn(world, room))

/** Whether he stands before them. */
const isAtTools = (world: World, { handyman }: GameState, config: Config) => {
  const here = handyman?.here
  const room = toolRoom(world)
  if (!here || here.through || room !== roomAt(world, here.place)) return false
  const tools = { ...toolsIn(world, room)!, id: "tools" }
  return nearestInReach(here.place, [tools], config) !== undefined
}

/** Whether both stand out front, and could speak. */
const areOutFront = (world: World, { maid, handyman }: GameState) => {
  const { smokingSpot } = world
  const both = [maid.here, handyman?.here]
  return (
    smokingSpot !== undefined &&
    both.every(
      (here) =>
        here &&
        !here.through &&
        roomAt(world, here.place) === roomAt(world, smokingSpot),
    )
  )
}

/** The state after a step of the day on which he gets his tools. */
const stepGoodbye = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const way = lastWayOf(state)
  if (way === "tools") {
    if (!isAtTools(world, state, config)) return state
    const has = withDeed(state, "sally-5-leaves", "toolsFetched")
    const { maid } = has
    return maid.here
      ? { ...has, maid: { ...maid, here: { ...maid.here, smokes: "onWay" } } }
      : has
  }
  if (way !== "waits" || haveWords(state)) return state
  if (state.stories?.quarrels?.told.includes("theGoodbye"))
    return withDeed(state, "sally-5-leaves", "goodbye")
  return areOutFront(world, state)
    ? beginWords(state, "theGoodbye", config)
    : state
}

/** The state after a step of either end. */
export const stepEnds = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const beat = underWay(state, "sally-5-leaves")
  if (!beat) return overNextDay(state, "sally-5-stays", config)
  const isNext = todayOf(state, config) > beat.day
  const comb =
    isNext && !beat.did.includes("combFound")
      ? withDeed(
          withTelling(state, "sally", "sallyHasComb"),
          ...(["sally-5-leaves", "combFound"] as const),
        )
      : stepGoodbye(world, state, config)
  return overNextDay(comb, "sally-5-leaves", config, (over) =>
    withoutTelling(over),
  )
}
