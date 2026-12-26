import { dayOf, MINUTES_PER_DAY, timeOf } from "../clock"
import type { Config } from "../config"
import type { GameState } from "../state"
import { roomAt, type World } from "../world"
import { beatOf, hasDone, underWay } from "./deeds"

/*
 * Joan, who is a spider. Sally knows her by name, and asks for one cobweb in a hallway to be
 * left there. Lyle sweeps it on that day, unless he is told not to. If she is gone Sally
 * says nothing for some days, not even to him, and works more slowly.
 */

type Known = Pick<GameState, "stories" | "step" | "playFrom">

/** A web in a hallway that hangs there now, if there is one. */
export const joanIn = (
  world: World,
  { webs }: Pick<GameState, "webs">,
): string | undefined =>
  Object.values(world.guestRooms)
    .map(({ hallwayEntrance }) => roomAt(world, hallwayEntrance))
    .flatMap((hallway) => world.rooms[hallway].webs ?? [])
    .find(({ id }) => !Object.hasOwn(webs, id))?.id

/** Whether it is swept, or was since. */
export const isJoanGone = ({
  stories,
  webs,
}: Pick<GameState, "stories" | "webs">): boolean => {
  const web = stories?.joan === undefined ? undefined : webs[stories.joan]
  return web !== undefined && "backAt" in web
}

/** What Lyle does about it: it is his next, or he leaves it, or it is a web like any other. */
export const joanFor = (
  state: Known,
  config: Config,
): Readonly<{ id: string; is: "next" | "left" }> | undefined => {
  const id = state.stories?.joan
  if (id === undefined) return undefined
  if (hasDone(state, "sally-1", "joanStays")) return { id, is: "left" }
  const beat = underWay(state, "sally-1")
  if (!beat) return undefined
  const { sweepsFrom } = config.stories.sally.joan
  const isTime =
    timeOf(state, config) >= beat.day * MINUTES_PER_DAY + sweepsFrom
  return { id, is: isTime || beat.did.includes("mayGo") ? "next" : "left" }
}

/** Whether Sally says nothing, as Joan is gone. */
export const isSilent = (state: Known, config: Config): boolean => {
  if (!hasDone(state, "sally-1", "joanGone")) return false
  const { day } = beatOf(state, "sally-1")!
  const today = dayOf(timeOf(state, config), config)
  return today <= day + config.stories.sally.joan.silentFor
}

/** How many steps of a task take her, by that. */
export const slowedBy = (
  state: Known,
  steps: number,
  config: Config,
): number =>
  isSilent(state, config)
    ? Math.ceil((steps * config.stories.sally.joan.slower) / 100)
    : steps
