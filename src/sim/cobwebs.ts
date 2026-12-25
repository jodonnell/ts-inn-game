import type { Config } from "./config"
import type { Web } from "./disrepair"
import { workAfter } from "./jobs"
import { numberIn } from "./random"
import { shared } from "./shared"
import type { GameState } from "./state"
import { roomAt, type World } from "./world"

/*
 * Cobwebs that players sweep away. A spider makes each anew after a day or two: when is
 * drawn as it is swept. Where they hang is up to the world: see disrepair.ts.
 */

/** Every web of the inn, by its id, with its room. */
type Webs = ReadonlyMap<string, Readonly<{ web: Web; room: string }>>
const known = new WeakMap<World, Webs>()

const websOf = (world: World): Webs => {
  const found =
    known.get(world) ??
    new Map(
      Object.entries(world.rooms).flatMap(([room, { webs = [] }]) =>
        webs.map((web) => [web.id, { web, room }] as const),
      ),
    )
  known.set(world, found)
  return found
}

/** Until when a web is gone that is swept now, and the random numbers after that. */
export const sweptUntil = (
  now: number,
  random: number,
  { cobweb }: Config,
): Readonly<{ backAt: number; random: number }> => {
  const waits = numberIn(cobweb.comesBack, random)
  return { backAt: Math.floor(now) + waits.value, random: waits.random }
}

/**
 * The webs after a step, given the ids of the jobs worked on, and the time then. None is
 * back while a player is in its room, who would see it appear, unless their window is gone.
 */
export const stepWebs = (
  world: World,
  { webs, players, random }: Pick<GameState, "webs" | "players" | "random">,
  worked: readonly string[],
  now: number,
  config: Config,
): Pick<GameState, "webs" | "random"> => {
  const { workSteps } = config.cobweb
  const all = websOf(world)
  const isSeen = (id: string) =>
    players.some(
      ({ place, away }) => !away && roomAt(world, place) === all.get(id)?.room,
    )
  const ids = new Set([
    ...Object.keys(webs),
    ...worked.filter((id) => all.has(id)),
  ])
  let drawn = random
  const after = [...ids].flatMap(
    (id): (readonly [string, GameState["webs"][string]])[] => {
      const web = webs[id] ?? { work: 0 }
      if ("backAt" in web)
        return now >= web.backAt && !isSeen(id) ? [] : [[id, web]]
      const work = workAfter(worked, id, web.work)
      if (work === 0) return []
      if (work < workSteps)
        return [[id, work === web.work ? web : { ...web, work }]]
      const { backAt, random } = sweptUntil(now, drawn, config)
      drawn = random
      return [[id, { backAt }]]
    },
  )
  return { webs: shared(webs, Object.fromEntries(after)), random: drawn }
}
