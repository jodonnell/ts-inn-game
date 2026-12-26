import { bedOf } from "./beds"
import type { Config } from "./config"
import type { Web } from "./disrepair"
import { workAfter, type Work } from "./jobs"
import { numberIn } from "@/src/shared/sim/random"
import { shared } from "./shared"
import type { GameState } from "./state"
import { distance, middleOf, roomAt, type World } from "./world"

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

/** The web over the bed of a guest room, if it has both: the one that hangs nearest to it. */
export const webOverBed = (world: World, room: string): Web | undefined => {
  const bed = bedOf(world, room)
  if (!bed) return undefined
  const far = ({ on }: Web) => distance(on, middleOf(bed))
  return (world.rooms[room].webs ?? []).toSorted(
    (one, other) => far(one) - far(other),
  )[0]
}

/** Whether it hangs there now, and isn't swept. */
export const isWebOverBed = (
  world: World,
  { webs }: Pick<GameState, "webs">,
  room: string,
): boolean => {
  const web = webOverBed(world, room)
  if (!web) return false
  return !(Object.hasOwn(webs, web.id) && "backAt" in webs[web.id])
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

/** When the first of these is back, or that one is being swept, by the webs of a state. */
const firstBack = new WeakMap<GameState["webs"], number>()

/** Until when nothing comes of these unless somebody sweeps, as no state ever changes. */
const quietUntil = (webs: GameState["webs"]): number => {
  const known = firstBack.get(webs)
  if (known !== undefined) return known
  const first = Object.values(webs).reduce(
    (least, web) => Math.min(least, "backAt" in web ? web.backAt : -Infinity),
    Infinity,
  )
  firstBack.set(webs, first)
  return first
}

/**
 * The webs after a step, given what was worked on, and the time then. None is
 * back while a player is in its room, who would see it appear, unless their window is gone.
 */
export const stepWebs = (
  world: World,
  { webs, players, random }: Pick<GameState, "webs" | "players" | "random">,
  worked: readonly Work[],
  now: number,
  config: Config,
): Pick<GameState, "webs" | "random"> => {
  const { workSteps } = config.cobweb
  const all = websOf(world)
  if (now < quietUntil(webs) && !worked.some(({ job }) => all.has(job)))
    return { webs, random }
  const isSeen = (id: string) =>
    players.some(
      ({ place, away }) => !away && roomAt(world, place) === all.get(id)?.room,
    )
  // In the order of the world, as each that goes draws a number, and a save keeps no other
  const ids = [...all.keys()].filter(
    (id) => Object.hasOwn(webs, id) || worked.some(({ job }) => job === id),
  )
  let drawn = random
  const after = ids.flatMap(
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
